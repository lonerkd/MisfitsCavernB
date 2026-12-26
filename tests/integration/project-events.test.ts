import { createHash } from 'node:crypto';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '@/lib/supabase/database.types';
import { PASSWORD, adminClient, anonClient, createCast, createPersona, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// The project event log (BACKLOG 3.88, build pack slice 1; migration 20261226120000_project_events). One row per change
// to a tracked project table, with who, how and which columns, no content. Append-only, readable by shapers only, and it
// never names a person the project cannot see. The log is the subject here, so what was written is read straight from
// the database (as postgres); what each persona may read goes through their own client and RLS.

let cast: Cast;
let projectId: string;
let db: pg.Client;

type Event = {
  id: string;
  txid: string;
  table_name: string;
  row_id: string;
  op: string;
  cols: string[];
  actor_user: string | null;
  source: string;
  surface: string | null;
  request_id: string | null;
  before_hash: string | null;
  after_hash: string | null;
};

async function eventsFor(rowId: string): Promise<Event[]> {
  const { rows } = await db.query<Event>('select * from public.project_events where row_id = $1 order by id', [rowId]);
  return rows;
}

async function addScene(client = cast.sam.client, pid = projectId, n = Math.floor(Math.random() * 1e6)) {
  const r = await client.from('scenes').insert({ project_id: pid, scene_number: n, title: 'KITCHEN', heading: 'INT. KITCHEN - NIGHT' }).select('id').single();
  expect(r.error).toBeNull();
  return r.data!.id;
}

async function setJordanRole(role: 'lead' | 'contributor' | 'viewer') {
  const u = await cast.sam.client.from('project_crew').update({ role }).eq('project_id', projectId).eq('user_id', cast.jordan.id).select('user_id');
  expect(u.error).toBeNull();
  expect(u.data).toHaveLength(1);
}

beforeAll(async () => {
  const url = process.env.SUPABASE_TEST_DB_URL;
  if (!url) throw new Error('SUPABASE_TEST_DB_URL is not set — integration global setup did not run.');
  db = new pg.Client({ connectionString: url });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Event log'));
});

afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

beforeEach(async () => {
  await setJordanRole('contributor');
});

describe('what the log writes', () => {
  it('an inserted scene writes one insert event naming the person', async () => {
    const id = await addScene();
    const ev = await eventsFor(id);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ table_name: 'scenes', op: 'insert', actor_user: cast.sam.id, source: 'ui', before_hash: null, cols: [] });
    expect(ev[0].after_hash).toMatch(/^[0-9a-f]{16}$/);
    expect(ev[0].txid).toBeTruthy();
  });

  it('an update lists only the columns that changed, and two quick edits chain their hashes', async () => {
    const id = await addScene();
    expect((await cast.sam.client.from('scenes').update({ heading: 'INT. HALL - DAY' }).eq('id', id)).error).toBeNull();
    expect((await cast.sam.client.from('scenes').update({ title: 'HALL' }).eq('id', id)).error).toBeNull();
    const [ins, first, second] = await eventsFor(id);
    expect(first).toMatchObject({ op: 'update', cols: ['heading'] });
    expect(first.cols).not.toContain('updated_at');
    expect(second).toMatchObject({ op: 'update', cols: ['title'] });
    // Append-only: the first edit is not folded into the second; the chain shows the order instead.
    expect(first.before_hash).toBe(ins.after_hash);
    expect(second.before_hash).toBe(first.after_hash);
  });

  it('a save that changes nothing, or the same save replayed, writes nothing more', async () => {
    const id = await addScene();
    const edit = { heading: 'EXT. ROOF - NIGHT' };
    expect((await cast.sam.client.from('scenes').update(edit).eq('id', id)).error).toBeNull();
    expect((await cast.sam.client.from('scenes').update(edit).eq('id', id)).error).toBeNull();
    expect((await eventsFor(id)).map((e) => e.op)).toEqual(['insert', 'update']);
  });

  it('a 2,000-row import is logged in one statement, with a head per row', async () => {
    const cat = await cast.sam.client.from('breakdown_categories').select('id').eq('project_id', projectId).limit(1).single();
    expect(cat.error).toBeNull();
    const rows = Array.from({ length: 2000 }, (_, i) => ({ project_id: projectId, category_id: cat.data!.id, name: `Prop ${i}` }));
    const started = Date.now();
    const made = await cast.sam.client.from('breakdown_elements').insert(rows).select('id');
    const ms = Date.now() - started;
    expect(made.error).toBeNull();
    const ids = made.data!.map((r) => r.id);
    const ev = await db.query<{ n: string }>(`select count(*) n from public.project_events where table_name = 'breakdown_elements' and op = 'insert' and row_id = any($1::uuid[])`, [ids]);
    const heads = await db.query<{ n: string }>(`select count(*) n from internal.row_heads where table_name = 'breakdown_elements' and row_id = any($1::uuid[])`, [ids]);
    expect(Number(ev.rows[0].n)).toBe(2000);
    expect(Number(heads.rows[0].n)).toBe(2000);
    console.info(`project events: 2,000-row insert took ${ms} ms`);
  });

  it('a script with no project writes nothing; a project script writes one event per save', async () => {
    const loose = await createScript(cast, null, 'loose');
    expect((await cast.sam.client.from('scripts').update({ content: 'loose 2' }).eq('id', loose)).error).toBeNull();
    expect(await eventsFor(loose)).toHaveLength(0);

    const scriptId = await createScript(cast, projectId, 'v0');
    for (let i = 1; i <= 5; i++) {
      expect((await cast.sam.client.from('scripts').update({ content: `v${i}` }).eq('id', scriptId)).error).toBeNull();
    }
    expect((await eventsFor(scriptId)).filter((e) => e.op === 'update')).toHaveLength(5);
  });

  it('private-layer writes (a private note, an intake item) are never logged', async () => {
    const note = await cast.sam.client.from('notes').insert({ body: 'only mine', scope: 'private', project_id: projectId, created_by: cast.sam.id }).select('id').single();
    expect(note.error).toBeNull();
    const intake = await cast.sam.client.from('intake_items').insert({ project_id: projectId, key: `ik1:note:${createHash('sha256').update(`spark ${Date.now()}`).digest('hex')}`, raw: 'a spark' }).select('id').single();
    expect(intake.error).toBeNull();
    expect(await eventsFor(note.data!.id)).toHaveLength(0);
    expect(await eventsFor(intake.data!.id)).toHaveLength(0);
  });

  it('surface and request come from the request headers; a bad surface is dropped, never refused', async () => {
    const requestId = crypto.randomUUID();
    const headed = (headers: Record<string, string>) =>
      createClient<Database>(process.env.SUPABASE_TEST_URL!, process.env.SUPABASE_TEST_ANON_KEY!, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers },
      });
    const phone = headed({ 'x-cavern-surface': 'phone', 'x-cavern-request': requestId });
    expect((await phone.auth.signInWithPassword({ email: cast.sam.email, password: PASSWORD })).error).toBeNull();
    const a = await addScene(phone);
    expect((await eventsFor(a))[0]).toMatchObject({ surface: 'phone', request_id: requestId });

    const bad = headed({ 'x-cavern-surface': 'Bad Value!' });
    expect((await bad.auth.signInWithPassword({ email: cast.sam.email, password: PASSWORD })).error).toBeNull();
    const b = await addScene(bad);
    expect((await eventsFor(b))[0]).toMatchObject({ surface: null, request_id: null });
  });
});

describe('who it names', () => {
  it('a writer who cannot open the project is recorded as no one', async () => {
    const id = await addScene();
    // What a definer RPC run by an outsider (moderation) looks like: postgres writing with Riley's claims.
    await db.query('begin');
    try {
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: cast.riley.id, role: 'authenticated' })]);
      await db.query(`update public.scenes set heading = 'HIDDEN' where id = $1`, [id]);
      const { rows } = await db.query<Event>(`select * from public.project_events where row_id = $1 and op = 'update'`, [id]);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ actor_user: null, source: 'job' });
    } finally {
      await db.query('rollback');
    }
  });

  it('a person leaving a project is named on their own crew row', async () => {
    const dana = await createPersona('dana');
    try {
      const add = await cast.sam.client.from('project_crew').insert({ project_id: projectId, user_id: dana.id, status: 'confirmed' }).select('id').single();
      expect(add.error).toBeNull();
      expect((await dana.client.from('project_crew').delete().eq('project_id', projectId).eq('user_id', dana.id)).error).toBeNull();
      const left = (await eventsFor(add.data!.id)).find((e) => e.op === 'delete');
      expect(left).toMatchObject({ actor_user: dana.id, source: 'ui' });
    } finally {
      await destroyCast({ dana });
    }
  });

  it('deleting an account still works, and its events stay with the name taken off', async () => {
    const erin = await createPersona('erin');
    const add = await cast.sam.client.from('project_crew').insert({ project_id: projectId, user_id: erin.id, status: 'confirmed' }).select('id').single();
    expect(add.error).toBeNull();
    const id = await addScene(erin.client);
    const before = (await eventsFor(id))[0];
    expect(before.actor_user).toBe(erin.id);

    expect((await erin.client.rpc('delete_my_account', { p_confirm: erin.username })).error).toBeNull();
    const after = (await eventsFor(id))[0];
    expect(after.actor_user).toBeNull();
    const { actor_user: _a, ...rest } = after;
    const { actor_user: _b, ...was } = before;
    expect(rest).toEqual(was);
    // The crew row the deletion removed is logged as no one, not as the account being deleted.
    expect((await eventsFor(add.data!.id)).find((e) => e.op === 'delete')).toMatchObject({ actor_user: null, source: 'job' });
  });
});

describe('append-only', () => {
  it('no client writes the log, the service key cannot touch it, and postgres cannot rewrite or truncate it', async () => {
    const id = await addScene();
    const [ev] = await eventsFor(id);
    const sam = cast.sam.client;
    expect((await sam.from('project_events').insert({ project_id: projectId, table_name: 'scenes', row_id: id, op: 'insert', after_hash: '0123456789abcdef' })).error).not.toBeNull();
    expect((await sam.from('project_events').update({ cols: ['x'] }).eq('id', Number(ev.id))).error).not.toBeNull();
    expect((await sam.from('project_events').delete().eq('id', Number(ev.id))).error).not.toBeNull();
    expect((await adminClient().from('project_events').select('id').limit(1)).error).not.toBeNull();

    await db.query('begin');
    try {
      await db.query('set local role service_role');
      await expect(db.query('select 1 from public.project_events limit 1')).rejects.toThrow(/permission denied/);
    } finally {
      await db.query('rollback');
    }
    for (const sql of [`update public.project_events set cols = '{}' where id = ${Number(ev.id)}`, 'truncate public.project_events']) {
      await db.query('begin');
      try {
        await expect(db.query(sql)).rejects.toThrow(/append-only/);
      } finally {
        await db.query('rollback');
      }
    }
    expect(await eventsFor(id)).toHaveLength(1);
  });
});

describe('who reads it', () => {
  it('shapers read the log; a viewer, an outsider and a visitor read nothing', async () => {
    const id = await addScene();
    const sees = async (p: Persona) => ((await p.client.from('project_events').select('id').eq('row_id', id)).data ?? []).length;
    expect(await sees(cast.sam)).toBe(1);
    expect(await sees(cast.jordan)).toBe(1);
    await setJordanRole('viewer');
    expect(await sees(cast.jordan)).toBe(0);
    expect(await sees(cast.riley)).toBe(0);
    expect(((await anonClient().from('project_events').select('id').eq('row_id', id)).data ?? []).length).toBe(0);
  });

  it('budget events need budget.read', async () => {
    const line = await cast.sam.client.from('budget_items').insert({ project_id: projectId, category: 'Camera', amount: 1000 }).select('id').single();
    expect(line.error).toBeNull();
    const count = async (p: Persona) => ((await p.client.from('project_events').select('id').eq('row_id', line.data!.id)).data ?? []).length;
    expect(await count(cast.sam)).toBe(1);
    // Jordan the production designer holds budget.read; as a writer (still a contributor, so a shaper) he does not.
    expect(await count(cast.jordan)).toBe(1);
    const setCraft = async (craft: string) => {
      expect((await cast.sam.client.from('project_crew_crafts').delete().eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
      expect((await cast.sam.client.from('project_crew').update({ craft }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
    };
    await setCraft('Writer');
    try {
      expect(await count(cast.jordan)).toBe(0);
    } finally {
      await setCraft('Production designer');
    }
  });

  it('project_changes is newest first, names the person, caps at 200, and gives a viewer nothing', async () => {
    const id = await addScene();
    expect((await cast.sam.client.from('scenes').update({ heading: 'INT. CELLAR - NIGHT' }).eq('id', id)).error).toBeNull();
    const r = await cast.sam.client.rpc('project_changes', { p_project: projectId, p_limit: 500 });
    expect(r.error).toBeNull();
    const rows = r.data!;
    expect(rows.length).toBe(200);
    const ids = rows.map((e) => Number(e.id));
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
    expect(rows[0]).toMatchObject({ row_id: id, op: 'update', actor_name: cast.sam.username, cols: ['heading'] });
    await setJordanRole('viewer');
    expect((await cast.jordan.client.rpc('project_changes', { p_project: projectId })).data).toEqual([]);
  });

  it('project_event_access says who can read the log and gives strangers no horizon', async () => {
    const read = async (p: Persona) => (await p.client.rpc('project_event_access', { p_project: projectId })).data?.[0];
    expect(await read(cast.sam)).toMatchObject({ can_read: true });
    expect(await read(cast.riley)).toMatchObject({ can_read: false, horizon_id: null, horizon_txid: null, held_back: false });
    await setJordanRole('viewer');
    expect(await read(cast.jordan)).toMatchObject({ can_read: false });
  });
});

describe('the feed', () => {
  it('orders by transaction then id and returns only what is newer than the cursor', async () => {
    const first = await cast.sam.client.rpc('project_events_since', { p_project: projectId, p_limit: 200 });
    expect(first.error).toBeNull();
    const rows = first.data!;
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = [rows[i - 1], rows[i]];
      const at = BigInt(String(a.txid));
      const bt = BigInt(String(b.txid));
      expect(at < bt || (at === bt && Number(a.id) < Number(b.id))).toBe(true);
    }
    const last = rows[rows.length - 1];
    const next = await cast.sam.client.rpc('project_events_since', { p_project: projectId, p_after_txid: last.txid, p_after_id: Number(last.id) });
    expect(next.error).toBeNull();
    for (const e of next.data!) {
      const t = BigInt(String(e.txid));
      expect(t > BigInt(String(last.txid)) || (t === BigInt(String(last.txid)) && Number(e.id) > Number(last.id))).toBe(true);
    }
  });

  it('holds back an open transaction and never skips it once it commits', async () => {
    const url = process.env.SUPABASE_TEST_DB_URL!;
    const a = new pg.Client({ connectionString: url });
    await a.connect();
    const readAll = async () => {
      const out: { id: number; txid: string; row_id: string }[] = [];
      let cursor: { txid: unknown; id: number } | null = null;
      for (;;) {
        const args: Database['public']['Functions']['project_events_since']['Args'] = {
          p_project: projectId,
          p_limit: 200,
          ...(cursor ? { p_after_txid: cursor.txid, p_after_id: cursor.id } : {}),
        };
        const r = await cast.sam.client.rpc('project_events_since', args);
        expect(r.error).toBeNull();
        if (!r.data!.length) return { out, cursor };
        for (const e of r.data!) out.push({ id: Number(e.id), txid: String(e.txid), row_id: e.row_id });
        const end: { txid: unknown; id: number } = r.data![r.data!.length - 1];
        cursor = { txid: end.txid, id: Number(end.id) };
      }
    };
    try {
      const sceneA = crypto.randomUUID();
      // A opens a transaction and writes a scene as Sam, and stays open.
      await a.query('begin');
      await a.query('set local role authenticated');
      await a.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: cast.sam.id, role: 'authenticated' })]);
      await a.query(`insert into public.scenes (id, project_id, scene_number, title) values ($1, $2, 990001, 'OPEN')`, [sceneA, projectId]);
      const aTxid = BigInt((await a.query<{ t: string }>('select pg_current_xact_id()::text t')).rows[0].t);

      // B writes and commits after A took its id.
      const sceneB = await addScene();
      const seen = await readAll();
      expect(seen.out.some((e) => e.row_id === sceneA)).toBe(false);
      expect(seen.out.some((e) => e.row_id === sceneB)).toBe(false);
      expect(seen.out.every((e) => BigInt(e.txid) < aTxid)).toBe(true);
      expect((await cast.sam.client.rpc('project_event_access', { p_project: projectId })).data?.[0]).toMatchObject({ held_back: true });

      await a.query('commit');
      const after = await cast.sam.client.rpc('project_events_since', {
        p_project: projectId,
        p_limit: 200,
        ...(seen.cursor ? { p_after_txid: seen.cursor.txid, p_after_id: seen.cursor.id } : {}),
      });
      expect(after.error).toBeNull();
      const rows = after.data!.map((e) => e.row_id);
      expect(rows).toContain(sceneA);
      expect(rows).toContain(sceneB);
    } finally {
      await a.query('rollback').catch(() => {});
      await a.end();
    }
  });
});

describe('retention and deletes', () => {
  it('pruning removes old history, keeps each row’s head and moves the horizon', async () => {
    const id = await addScene();
    for (const heading of ['INT. ONE', 'INT. TWO']) {
      expect((await cast.sam.client.from('scenes').update({ heading }).eq('id', id)).error).toBeNull();
    }
    const ev = await eventsFor(id);
    expect(ev).toHaveLength(3);
    await db.query('begin');
    try {
      // Back-date the three events with the append-only trigger off, inside this rolled-back transaction.
      await db.query('alter table public.project_events disable trigger project_events_append_only');
      await db.query(`update public.project_events set at = now() - interval '40 days' where row_id = $1`, [id]);
      await db.query('alter table public.project_events enable trigger project_events_append_only');
      const pruned = await db.query<{ n: number }>('select internal.prune_project_events() n');
      expect(pruned.rows[0].n).toBeGreaterThanOrEqual(2);
      const left = await db.query<{ id: string }>('select id from public.project_events where row_id = $1', [id]);
      expect(left.rows.map((r) => r.id)).toEqual([ev[2].id]);
      const horizon = await db.query<{ pruned_id: string }>('select pruned_id from internal.project_event_horizon where project_id = $1', [projectId]);
      expect(BigInt(horizon.rows[0].pruned_id)).toBeGreaterThanOrEqual(BigInt(ev[1].id));
    } finally {
      await db.query('rollback');
    }
  });

  it('deleting a project leaves no events, heads or horizon behind', async () => {
    const p = await cast.sam.client.from('projects').insert({ title: 'Short lived', creator_id: cast.sam.id }).select('id').single();
    expect(p.error).toBeNull();
    await addScene(cast.sam.client, p.data!.id);
    const count = async () => {
      const { rows } = await db.query<{ e: string; h: string; z: string }>(
        `select (select count(*) from public.project_events where project_id = $1) e,
                (select count(*) from internal.row_heads where project_id = $1) h,
                (select count(*) from internal.project_event_horizon where project_id = $1) z`,
        [p.data!.id],
      );
      return rows[0];
    };
    expect(Number((await count()).e)).toBeGreaterThan(0);
    expect((await cast.sam.client.from('projects').delete().eq('id', p.data!.id)).error).toBeNull();
    expect(await count()).toEqual({ e: '0', h: '0', z: '0' });
  });
});
