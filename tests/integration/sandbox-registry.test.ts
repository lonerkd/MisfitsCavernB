import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Json } from '@/lib/supabase/database.types';
import { mayRegister, mayRegisterTable } from '@/lib/api/registry-deny';
import { getSandbox } from '@/lib/api/handlers/sandboxes';
import { getWritable } from '@/lib/api/handlers/registry';
import { listScheduleDays } from '@/lib/api/handlers/tools';
import { ApiError } from '@/lib/api/errors';
import { resolveAgent } from '@/lib/api/session';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// More of the project through sandboxes (BACKLOG 3.88 slice 14; migration 20270102020000_sandbox_registry_more). The
// registry is checked against the grants, the deny list and the event log; each new table is staged and applied as a
// person, and an agent's apply waits for review where it must. Sam owns the project; agents carry real tokens.
let cast: Cast;
let pid: string;
let other: string;
let db: pg.Client;

const SECRET = process.env.SUPABASE_TEST_JWT_SECRET || 'super-secret-jwt-token-with-at-least-32-characters-long';
const deps = {
  env: { NEXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_TEST_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.SUPABASE_TEST_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_TEST_SERVICE_KEY },
  key: { alg: 'HS256' as const, secret: SECRET }, flagEnv: 'local' as const,
};
const ALPHA = 'abcdefghijklmnopqrstuvwxyz0123456789';
type Client = Persona['client'];

async function agentOf(owner: Persona, scopes: string[], mode: 'review' | 'direct', withPrincipal = false) {
  const prefix = `cav_${Array.from(randomBytes(8), (b) => ALPHA[b % 36]).join('')}`;
  const token = `${prefix}_${randomBytes(32).toString('base64url')}`;
  const r = await owner.client.rpc('agent_register', { p_name: 'registry bot', p_kind: 'api', p_prefix: prefix, p_hash: createHash('sha256').update(token).digest('hex'), p_days: 30 });
  expect(r.error).toBeNull();
  for (const scope of scopes) expect((await owner.client.rpc('agent_grant', { p_agent: r.data as string, p_project: pid, p_scope: scope, p_apply_mode: mode })).error).toBeNull();
  const a = await resolveAgent(`Bearer ${token}`, deps);
  return withPrincipal ? (a as unknown as Client) : a.client;
}
async function agentWith(owner: Persona, scopes: string[]) {
  return (await agentOf(owner, scopes, 'review', true)) as unknown as Awaited<ReturnType<typeof resolveAgent>>;
}
async function open(c: Client, tools: string[]) {
  const r = await c.rpc('sandbox_open', { p_project: pid, p_name: 'registry', p_tools: tools });
  expect(r.error).toBeNull();
  return (r.data as { id: string }).id;
}
const stage = (c: Client, sid: string, changes: unknown[]) => c.rpc('sandbox_stage', { p_sandbox: sid, p_changes: changes as Json });
const apply = async (c: Client, sid: string) => {
  const r = await c.rpc('sandbox_submit', { p_sandbox: sid, p_mode: 'apply' });
  return { error: r.error, data: r.data as { ok: boolean; state?: string; conflicts?: Array<{ kind: string }>; applied?: Array<{ row_id: string }> } };
};
async function version(c: Client, sid: string, table: string, id: string) {
  const r = await c.rpc('sandbox_versions', { p_sandbox: sid, p_table: table, p_ids: [id] });
  expect(r.error).toBeNull();
  return (r.data as { version: number }[])[0].version;
}
const one = async <T,>(sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows[0] as T;
async function stagedFails(c: Client, sid: string, change: unknown, message: string) {
  const r = await stage(c, sid, [change]);
  expect(r.error?.message).toBe(message);
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'Registry'));
  ({ projectId: other } = await createCrewedProject(cast, 'Registry elsewhere'));
});
afterEach(async () => {
  await db.query(`update public.sandboxes set state = 'abandoned' where project_id = any($1) and state in ('open', 'in_review')`, [[pid, other]]);
});
afterAll(async () => {
  await db.query(`delete from internal.api_meter where principal like 'a:%'`);
  await destroyCast(cast);
  await db.end();
});

describe('the registry', () => {
  it('registers a column only where a person may write it directly', async () => {
    const rows = (await db.query(`select table_name, column_name, insertable, updatable,
        has_column_privilege('authenticated', 'public.' || table_name, column_name, 'INSERT') as can_insert,
        has_column_privilege('authenticated', 'public.' || table_name, column_name, 'UPDATE') as can_update
      from internal.api_columns`)).rows;
    expect(rows.length).toBeGreaterThan(30);
    for (const r of rows) {
      if (r.insertable) expect(r.can_insert, `${r.table_name}.${r.column_name}`).toBe(true);
      if (r.updatable) expect(r.can_update, `${r.table_name}.${r.column_name}`).toBe(true);
    }
  });

  it('holds no denied column and no people, publishing or money table', async () => {
    for (const r of (await db.query(`select table_name, column_name from internal.api_columns`)).rows) {
      expect(mayRegister(r.table_name, r.column_name), `${r.table_name}.${r.column_name}`).toBe(true);
    }
    for (const r of (await db.query(`select table_name from internal.api_tables`)).rows) expect(mayRegisterTable(r.table_name), r.table_name).toBe(true);
  });

  it('holds only tables with a uuid id and a project, each tracked by the event log', async () => {
    for (const r of (await db.query(`select t.table_name,
        (select data_type from information_schema.columns c where c.table_schema = 'public' and c.table_name = t.table_name and c.column_name = 'id') as id_type,
        exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t.table_name and c.column_name = 'project_id') as has_project,
        (select count(*) from pg_trigger g where g.tgrelid = ('public.' || t.table_name)::regclass and g.tgname like 'project_events_%')::int as triggers
      from internal.api_tables t`)).rows) {
      expect([r.table_name, r.id_type, r.has_project, r.triggers]).toEqual([r.table_name, 'uuid', true, 3]);
    }
  });

  it('marks what each table takes, what waits for a person and what is seen row by row', async () => {
    const flags = Object.fromEntries((await db.query(`select table_name, ops, always_review, row_scoped from internal.api_tables`)).rows
      .map((r) => [r.table_name, [r.ops, r.always_review, r.row_scoped]]));
    expect(flags).toEqual({
      project_items: [['insert', 'update', 'delete'], false, false],
      links: [['insert', 'delete'], false, false],
      scenes: [['update'], false, false],
      shoot_days: [['insert', 'update'], true, false],
      breakdown_elements: [['insert', 'update', 'delete'], false, false],
      media: [['insert', 'update'], false, true],
      mood_boards: [['insert', 'update'], false, true],
      mood_board_items: [['insert', 'update', 'delete'], false, true],
    });
  });

  it('is readable by a signed-in person as flags and words only, and not by anon', async () => {
    const r = await cast.riley.client.rpc('api_registry');
    expect(r.error).toBeNull();
    const media = (r.data as Array<Record<string, unknown>>).find((t) => t.table === 'media')!;
    expect(Object.keys(media).sort()).toEqual(['always_review', 'columns', 'label', 'ops', 'propose_only', 'read_scope', 'row_scoped', 'table', 'tool', 'write_scope']);
    expect(media).toMatchObject({ label: 'Library item', row_scoped: true });
    const anon = await db.query(`select has_function_privilege('anon', 'public.api_registry()', 'EXECUTE') as ok`);
    expect(anon.rows[0].ok).toBe(false);
  });
});

describe('staging checks the operation and the values', () => {
  it('refuses a link update, a thing’s kind change, a scene insert and a scene heading', async () => {
    const things = await open(cast.sam.client, ['things']);
    await stagedFails(cast.sam.client, things, { table: 'links', op: 'update', row_id: randomUUID(), base_event: 0, patch: { kind: 'x' } }, 'bad_op');
    await stagedFails(cast.sam.client, things, { table: 'project_items', op: 'update', row_id: randomUUID(), base_event: 0, patch: { kind: 'idea' } }, 'bad_column');
    const scenes = await open(cast.sam.client, ['scenes']);
    await stagedFails(cast.sam.client, scenes, { table: 'scenes', op: 'insert', row_id: randomUUID(), patch: { note: 'x' } }, 'bad_op');
    await stagedFails(cast.sam.client, scenes, { table: 'scenes', op: 'update', row_id: randomUUID(), base_event: 0, patch: { heading: 'INT. X' } }, 'bad_column');
    await stagedFails(cast.sam.client, scenes, { table: 'scenes', op: 'delete', row_id: randomUUID(), base_event: 0 }, 'bad_op');
  });

  it('refuses a value outside a column’s list, and a file-backed Library item', async () => {
    const bd = await open(cast.sam.client, ['breakdown']);
    await stagedFails(cast.sam.client, bd, { table: 'breakdown_elements', op: 'insert', row_id: randomUUID(), patch: { name: 'Lamp', status: 'lost' } }, 'bad_value');
    await stagedFails(cast.sam.client, bd, { table: 'breakdown_elements', op: 'insert', row_id: randomUUID(), patch: { name: 'Lamp', cost: 5 } }, 'bad_column');
    const lib = await open(cast.sam.client, ['library']);
    await stagedFails(cast.sam.client, lib, { table: 'media', op: 'insert', row_id: randomUUID(), patch: { kind: 'image', title: 'x' } }, 'bad_value');
    await stagedFails(cast.sam.client, lib, { table: 'media', op: 'update', row_id: randomUUID(), base_event: 0, patch: { shared: true } }, 'bad_column');
    await stagedFails(cast.sam.client, lib, { table: 'mood_boards', op: 'update', row_id: randomUUID(), base_event: 0, patch: { access: 'open' } }, 'bad_column');
  });
});

describe('the new tables apply as the person', () => {
  it('changes a scene’s note', async () => {
    const scene = await one<{ id: string }>(`insert into public.scenes (project_id, scene_number, title, heading) values ($1, 1, 'Kitchen', 'INT. KITCHEN - DAY') returning id`, [pid]);
    const sid = await open(cast.sam.client, ['scenes']);
    const v = await version(cast.sam.client, sid, 'scenes', scene.id);
    expect((await stage(cast.sam.client, sid, [{ table: 'scenes', op: 'update', row_id: scene.id, base_event: v, base: { note: null }, patch: { note: 'Shoot wide first' } }])).error).toBeNull();
    const r = await apply(cast.sam.client, sid);
    expect(r.data).toMatchObject({ ok: true, state: 'merged' });
    expect((await one<{ note: string }>(`select note from public.scenes where id = $1`, [scene.id])).note).toBe('Shoot wide first');
  });

  it('adds a breakdown element, and names a category from another project as missing', async () => {
    const mine = await one<{ id: string }>(`insert into public.breakdown_categories (project_id, key, label, color) values ($1, 'props_t', 'Props', '#aa0000') returning id`, [pid]);
    const theirs = await one<{ id: string }>(`insert into public.breakdown_categories (project_id, key, label, color) values ($1, 'props_t', 'Props', '#aa0000') returning id`, [other]);
    const sid = await open(cast.sam.client, ['breakdown']);
    await stage(cast.sam.client, sid, [{ table: 'breakdown_elements', op: 'insert', row_id: randomUUID(), patch: { category_id: mine.id, name: 'Lamp', status: 'needed' } }]);
    expect((await apply(cast.sam.client, sid)).data).toMatchObject({ ok: true });
    const bad = await open(cast.sam.client, ['breakdown']);
    await stage(cast.sam.client, bad, [{ table: 'breakdown_elements', op: 'insert', row_id: randomUUID(), patch: { category_id: theirs.id, name: 'Chair' } }]);
    const r = await apply(cast.sam.client, bad);
    expect(r.data.ok).toBe(false);
    expect(r.data.conflicts?.[0].kind).toBe('missing_target');
  });

  it('keeps a Library note and a board with a card; a card with two things is invalid', async () => {
    const sid = await open(cast.sam.client, ['library']);
    const board = randomUUID();
    await stage(cast.sam.client, sid, [
      { table: 'media', op: 'insert', row_id: randomUUID(), patch: { kind: 'note', title: 'Night market', notes: 'Neon, wet streets' } },
      { table: 'mood_boards', op: 'insert', row_id: board, patch: { name: 'Tone', template: 'tone' } },
    ]);
    const r = await apply(cast.sam.client, sid);
    expect(r.data).toMatchObject({ ok: true });
    const boardId = r.data.applied!.find((a) => (a as { table?: string }).table === 'mood_boards')!.row_id;
    const who = await one<{ created_by: string }>(`select created_by from public.mood_boards where id = $1`, [boardId]);
    expect(who.created_by).toBe(cast.sam.id);
    const cards = await open(cast.sam.client, ['library']);
    await stage(cast.sam.client, cards, [{ table: 'mood_board_items', op: 'insert', row_id: randomUUID(), patch: { board_id: boardId, note: 'Rain', entity_id: randomUUID() } }]);
    const two = await apply(cast.sam.client, cards);
    expect(two.data.ok).toBe(false);
    expect(['invalid', 'missing_target']).toContain(two.data.conflicts?.[0].kind);
  });

  it('holds back a Library item’s values from the review body, field names only', async () => {
    const note = await one<{ id: string }>(`insert into public.media (project_id, kind, title, notes) values ($1, 'note', 'Secret', 'Private words') returning id`, [pid]);
    const sid = await open(cast.sam.client, ['library']);
    const v = await version(cast.sam.client, sid, 'media', note.id);
    await stage(cast.sam.client, sid, [{ table: 'media', op: 'update', row_id: note.id, base_event: v, base: { title: 'Secret' }, patch: { title: 'Open' } }]);
    const got = await getSandbox(cast.sam.client, { kind: 'person', userId: cast.sam.id }, sid);
    expect(got.changes[0]).toMatchObject({ table: 'media', row_scoped: true, base: { title: null } });
  });

  it('names a value a row’s own rule refuses as invalid, and writes nothing', async () => {
    const scene = await one<{ id: string }>(`insert into public.scenes (project_id, scene_number, title, heading) values ($1, 2, 'Hall', 'INT. HALL - NIGHT') returning id`, [pid]);
    const sid = await open(cast.sam.client, ['scenes']);
    const v = await version(cast.sam.client, sid, 'scenes', scene.id);
    await stage(cast.sam.client, sid, [{ table: 'scenes', op: 'update', row_id: scene.id, base_event: v, patch: { color: 'red' } }]);
    const r = await apply(cast.sam.client, sid);
    expect(r.data.ok).toBe(false);
    expect(r.data.conflicts?.[0].kind).toBe('invalid');
  });

  it('refuses a shoot day number already taken as a duplicate', async () => {
    await db.query(`insert into public.shoot_days (project_id, day_number) values ($1, 7)`, [pid]);
    const sid = await open(cast.sam.client, ['schedule']);
    await stage(cast.sam.client, sid, [{ table: 'shoot_days', op: 'insert', row_id: randomUUID(), patch: { day_number: 7 } }]);
    const r = await apply(cast.sam.client, sid);
    expect(r.data.conflicts?.[0].kind).toBe('duplicate');
  });
});

describe('the shoot days a draft picks from', () => {
  it('lists the project’s days in order for crew, and nothing for an outsider', async () => {
    await db.query(`insert into public.shoot_days (project_id, day_number, shoot_date) values ($1, 41, '2027-03-02'), ($1, 40, '2027-03-01')`, [pid]);
    const r = await listScheduleDays(cast.jordan.client, { kind: 'person', userId: cast.jordan.id }, pid, new URLSearchParams());
    const mine = r.items.filter((d) => d.day_number >= 40);
    expect(mine.map((d) => [d.day_number, d.shoot_date])).toEqual([[40, '2027-03-01'], [41, '2027-03-02']]);
    const err = await listScheduleDays(cast.riley.client, { kind: 'person', userId: cast.riley.id }, pid, new URLSearchParams()).catch((e) => e);
    expect((err as ApiError).status).toBe(404);
  });
});

describe('what a caller may change', () => {
  it('lists every table for a person, the granted ones for an agent, and nothing for an outsider', async () => {
    const all = await getWritable(cast.sam.client, { kind: 'person', userId: cast.sam.id }, pid, new URLSearchParams());
    expect(all.tables.map((t) => t.table).sort()).toEqual(['breakdown_elements', 'links', 'media', 'mood_board_items', 'mood_boards', 'project_items', 'scenes', 'shoot_days']);
    const { client, principal } = await agentWith(cast.sam, ['project.read', 'library.read', 'library.write']);
    const mine = await getWritable(client, principal, pid, new URLSearchParams());
    expect(mine.tables.map((t) => t.table).sort()).toEqual(['media', 'mood_board_items', 'mood_boards']);
    const err = await getWritable(cast.riley.client, { kind: 'person', userId: cast.riley.id }, pid, new URLSearchParams()).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(404);
  });
});

describe('crew and an outsider', () => {
  it('an outsider cannot open a sandbox for any new tool', async () => {
    for (const tool of ['scenes', 'schedule', 'breakdown', 'library']) {
      const r = await cast.riley.client.rpc('sandbox_open', { p_project: pid, p_name: 'nope', p_tools: [tool] });
      expect(r.error?.message, tool).toBe('not_found');
    }
  });

  it('crew apply exactly what their own row security lets them write directly', async () => {
    const mk = async (n: number) => (await one<{ id: string }>(`insert into public.scenes (project_id, scene_number, title, heading) values ($1, $2, 'S', 'INT. S - DAY') returning id`, [pid, n])).id;
    const direct = await mk(31), staged = await mk(32);
    const d = await cast.jordan.client.from('scenes').update({ note: 'Direct' }).eq('id', direct).select('id');
    const directWrote = (d.data ?? []).length === 1;
    const sid = await open(cast.jordan.client, ['scenes']);
    const v = await version(cast.jordan.client, sid, 'scenes', staged);
    expect((await stage(cast.jordan.client, sid, [{ table: 'scenes', op: 'update', row_id: staged, base_event: v, patch: { note: 'Staged' } }])).error).toBeNull();
    const r = await apply(cast.jordan.client, sid);
    const note = (await one<{ note: string | null }>(`select note from public.scenes where id = $1`, [staged])).note;
    expect(note === 'Staged').toBe(directWrote);
    if (!directWrote) expect(r.data.conflicts?.[0].kind).toBe('not_permitted');
  });
});

describe('an agent’s apply', () => {
  it('always waits for review on a shoot day, even with a direct grant', async () => {
    const agent = await agentOf(cast.sam, ['schedule.read', 'schedule.write'], 'direct');
    const sid = await open(agent, ['schedule']);
    expect((await stage(agent, sid, [{ table: 'shoot_days', op: 'insert', row_id: randomUUID(), patch: { day_number: 21 } }])).error).toBeNull();
    const r = await apply(agent, sid);
    expect(r.error?.message).toBe('needs_review');
  });

  it('waits for review on a link that says where a thing came from, and applies a plain one directly', async () => {
    const agent = await agentOf(cast.sam, ['items.read', 'items.write'], 'direct');
    const a = await one<{ id: string }>(`insert into public.project_items (project_id, kind, label, fields) values ($1, 'idea', 'From', '{}') returning id`, [pid]);
    const b = await one<{ id: string }>(`insert into public.project_items (project_id, kind, label, fields) values ($1, 'idea', 'To', '{}') returning id`, [pid]);
    const link = (kind: string) => ({ table: 'links', op: 'insert', row_id: randomUUID(), patch: { from_entity: a.id, to_entity: b.id, kind } });
    const prov = await open(agent, ['things']);
    await stage(agent, prov, [link('derived_from')]);
    expect((await apply(agent, prov)).error?.message).toBe('needs_review');
    const plain = await open(agent, ['things']);
    await stage(agent, plain, [link('related')]);
    const r = await apply(agent, plain);
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ ok: true });
  });
});
