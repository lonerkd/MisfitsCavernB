import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { listEvents } from '@/lib/api/handlers/events';
import type { Principal } from '@/lib/api/principal';
import { ROW_SCOPED } from '@/lib/changes/visible';
import { TRACKED_TABLES } from '@/lib/changes/columns';
import { decodeCursor, encodeCursor } from '@/lib/changes/cursor';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// GET /api/v1/projects/{pid}/events (BACKLOG 3.88, slice 3): the handler run with each persona's own client, so RLS on
// the log, the projects and the row-scoped tables decides what comes back.
let cast: Cast;
let projectId: string;
let db: pg.Client;

const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const q = (s = '') => new URLSearchParams(s);
const call = (p: Persona, params = '', pid = projectId) => listEvents(p.client, me(p), pid, q(params));
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
async function addScene(n: number, client = cast.sam.client) {
  const r = await client.from('scenes').insert({ project_id: projectId, scene_number: n, title: 'KITCHEN', heading: 'INT. KITCHEN - NIGHT' }).select('id').single();
  expect(r.error).toBeNull();
  return r.data!.id;
}
async function setJordanRole(role: 'contributor' | 'viewer') {
  expect((await cast.sam.client.from('project_crew').update({ role }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Events API'));
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});
beforeEach(async () => { await setJordanRole('contributor'); });

describe('the events endpoint, page mode', () => {
  it('the owner reads newest first, with names', async () => {
    const id = await addScene(1);
    expect((await cast.sam.client.from('scenes').update({ heading: 'INT. HALL - DAY' }).eq('id', id)).error).toBeNull();
    const page = await call(cast.sam);
    expect(page.items[0]).toMatchObject({ row_id: id, op: 'update', cols: ['heading'], table: 'scenes', actor: { user: { id: cast.sam.id, name: cast.sam.username }, agent: null } });
    const ids = page.items.map((e) => e.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
    expect(page.next).toBeNull();
  });

  it('pages with before and caps the limit at 200', async () => {
    for (let i = 10; i < 14; i++) await addScene(i);
    const first = await call(cast.sam, 'limit=2');
    expect(first.items).toHaveLength(2);
    expect(first.next).toBe(String(first.items[1].id));
    const second = await call(cast.sam, `limit=2&before=${first.next}`);
    expect(second.items.every((e) => e.id < Number(first.next))).toBe(true);
    expect((await call(cast.sam, 'limit=500')).items.length).toBeLessThanOrEqual(200);
  });
});

describe('the events endpoint, feed mode', () => {
  it('returns oldest first and resumes from next, which is never null', async () => {
    const a = await call(cast.sam, 'after=start&limit=3');
    expect(a.items.length).toBe(3);
    const ids = a.items.map((e) => e.id);
    expect(ids).toEqual([...ids].sort((x, y) => x - y));
    expect(decodeCursor(a.next!)).toMatchObject({ id: ids[2] });
    const b = await call(cast.sam, `after=${a.next}&limit=200`);
    expect(b.items.every((e) => !ids.includes(e.id))).toBe(true);
    const end = await call(cast.sam, `after=${b.next}`);
    expect(end.items).toEqual([]);
    expect(end.next).toBe(b.next);
  });

  it('a cursor older than the retention horizon is 410 stale_cursor', async () => {
    const p = await cast.sam.client.from('projects').insert({ title: 'Pruned', creator_id: cast.sam.id }).select('id').single();
    expect(p.error).toBeNull();
    await db.query(`insert into internal.project_event_horizon (project_id, pruned_txid, pruned_id) values ($1, '999999999999'::xid8, 1)`, [p.data!.id]);
    const e = await refused(call(cast.sam, `after=${encodeCursor({ txid: '5', id: 1 })}`, p.data!.id));
    expect(e.status).toBe(410);
    expect(e.details).toEqual({ reason: 'pruned' });
    expect((await call(cast.sam, 'after=start', p.data!.id)).items.length).toBeGreaterThan(0);
  });
});

describe('the meter', () => {
  const spent = async () => Number((await db.query(`select coalesce(sum(calls), 0) as n from internal.api_meter where principal = $1`, [`u:${cast.sam.id}`])).rows[0].n);
  it('a read takes one call from the person asking, and a request that is refused before any work takes none', async () => {
    await db.query(`delete from internal.api_meter where principal = $1`, [`u:${cast.sam.id}`]);
    await call(cast.sam);
    expect(await spent()).toBe(1);
    await call(cast.sam, 'limit=5');
    expect(await spent()).toBe(2);
    expect((await refused(call(cast.sam, 'after=nonsense'))).code).toBe('invalid');
    expect(await spent()).toBe(2);
  });
});

describe('who reads it', () => {
  it('a viewer is 403 not_a_shaper and an outsider 404', async () => {
    await setJordanRole('viewer');
    const v = await refused(call(cast.jordan));
    expect(v.status).toBe(403);
    expect(v.details).toEqual({ reason: 'not_a_shaper' });
    expect((await refused(call(cast.riley))).status).toBe(404);
  });

  it('both after and before is 400 bad_cursor; a bad project id is 400 bad_id', async () => {
    expect((await refused(call(cast.sam, 'after=start&before=5'))).details).toMatchObject({ reason: 'bad_cursor' });
    expect((await refused(call(cast.sam, '', 'not-a-uuid'))).details).toMatchObject({ reason: 'bad_id' });
  });

  it('a change to a hidden file is dropped for a contributor and kept for the creator', async () => {
    const m = await cast.sam.client.from('media').insert({ project_id: projectId, kind: 'link', external_url: 'https://example.com/ref', title: 'Ref' }).select('id').single();
    expect(m.error).toBeNull();
    await db.query('update public.media set hidden_at = now() where id = $1', [m.data!.id]);
    const sees = async (p: Persona) => (await call(p, 'limit=200')).items.filter((e) => e.row_id === m.data!.id).length;
    expect(await sees(cast.sam)).toBeGreaterThan(0);
    expect(await sees(cast.jordan)).toBe(0);
  });

  it('a masked writer shows no person', async () => {
    const id = await addScene(40);
    await db.query('begin');
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: cast.riley.id, role: 'authenticated' })]);
    await db.query(`update public.scenes set heading = 'MODERATED' where id = $1`, [id]);
    await db.query('commit');
    const line = (await call(cast.sam)).items.find((e) => e.row_id === id && e.op === 'update');
    expect(line?.actor).toEqual({ user: null, agent: null });
    expect(line?.source).toBe('job');
  });
});

describe('the row-scoped list', () => {
  it('names every tracked table whose read policy is narrower than the project', async () => {
    const allowed = new Set('internal can_access_project is_project_member is_project_creator project_id id creator_id user_id created_by visibility private text select auth uid as or and is null not'.split(' '));
    // budget_items and production_records are gated by budget.read on the log itself, which is at least as narrow.
    const logGated = new Set(['budget_items', 'production_records', 'project_documents']);
    const { rows } = await db.query<{ tablename: string; qual: string }>(
      `select tablename, qual from pg_policies where schemaname = 'public' and permissive = 'PERMISSIVE' and cmd in ('SELECT', 'ALL') and tablename = any($1)`, [TRACKED_TABLES]);
    const narrower = new Set(rows.filter((r) => [...(r.qual ?? '').matchAll(/[A-Za-z_]+/g)].some((m) => !allowed.has(m[0].toLowerCase()))).map((r) => r.tablename));
    for (const t of narrower) expect(ROW_SCOPED.includes(t as never) || logGated.has(t), t).toBe(true);
  });
});
