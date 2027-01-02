import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { openSandbox, stageChanges, submitSandbox } from '@/lib/api/handlers/sandboxes';
import type { Principal } from '@/lib/api/principal';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// A staged change that names a row the same sandbox inserts (BACKLOG 3.88, slice 11; `20270102060000`). The insert
// takes a new id when applied; a later change naming its staged key takes that id. Sam owns the project, Jordan is
// crew, Riley an outsider.
let cast: Cast;
let pid: string;
let db: pg.Client;
const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const j = (v: unknown) => JSON.stringify(v);
const thing = (key: string, label: string) => ({ table: 'project_items', op: 'insert', row_id: key, patch: { kind: 'idea', label, fields: {} } });

async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'Staged links'));
});
afterEach(async () => {
  await db.query(`update public.sandboxes set state = 'abandoned' where project_id = $1 and state in ('open', 'in_review')`, [pid]);
});
afterAll(async () => {
  await db.query(`delete from internal.api_meter where principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
  await destroyCast(cast);
  await db.end();
});

describe('a change that names a row the same draft adds', () => {
  it('links two new things by their staged keys, and the link joins the rows they became', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'New pair' }));
    const a = randomUUID(); const b = randomUUID();
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
      thing(a, 'Lighthouse keeper'), thing(b, 'Lighthouse'),
      { table: 'links', op: 'insert', row_id: randomUUID(), patch: { from_entity: a.toUpperCase(), to_entity: b, kind: 'lives_in' } },
    ] }));
    const r = await submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' }));
    expect(r.state).toBe('merged');
    const ids = Object.fromEntries((r.applied ?? []).filter((x) => x.table === 'project_items').map((x) => [x.change_id, x.row_id]));
    const rows = await db.query(`select id, label from public.project_items where project_id = $1 and id = any($2)`, [pid, Object.values(ids)]);
    const keeper = rows.rows.find((x) => x.label === 'Lighthouse keeper')!.id as string;
    const place = rows.rows.find((x) => x.label === 'Lighthouse')!.id as string;
    expect([keeper, place]).not.toContain(a);
    const link = await db.query(`select from_entity, to_entity from public.links where project_id = $1 and kind = 'lives_in'`, [pid]);
    expect(link.rows).toEqual([{ from_entity: keeper, to_entity: place }]);
  });

  it('puts a card on a board the same draft makes', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'New board', tools: ['library'] }));
    const board = randomUUID();
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
      { table: 'mood_boards', op: 'insert', row_id: board, patch: { name: 'Harbour at night', template: 'free' } },
      { table: 'mood_board_items', op: 'insert', row_id: randomUUID(), patch: { board_id: board, note: 'Sodium lamps', x: 10, y: 20 } },
    ] }));
    expect((await submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    const r = await db.query(`select b.id as board, i.board_id from public.mood_boards b join public.mood_board_items i on i.board_id = b.id
                               where b.project_id = $1 and b.name = 'Harbour at night'`, [pid]);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].board).not.toBe(board);
  });

  it('leaves a key no row in the draft took as it is, so the link names nothing and the draft writes nothing', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Dangling' }));
    const a = randomUUID();
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
      thing(a, 'Tide table'),
      { table: 'links', op: 'insert', row_id: randomUUID(), patch: { from_entity: a, to_entity: randomUUID(), kind: 'names' } },
    ] }));
    const e = await refused(submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' })));
    expect([e.status, e.details.reason]).toEqual([409, 'conflict']);
    expect((e.details.conflicts as Array<{ kind: string }>)[0].kind).toBe('missing_target');
    expect((await db.query(`select 1 from public.project_items where project_id = $1 and label = 'Tide table'`, [pid])).rowCount).toBe(0);
  });

  it('applies a link staged before the things it names', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Link first' }));
    const a = randomUUID(); const b = randomUUID();
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
      { table: 'links', op: 'insert', row_id: randomUUID(), patch: { from_entity: a, to_entity: b, kind: 'guards' } },
      thing(a, 'Harbour master'), thing(b, 'Harbour'),
    ] }));
    expect((await submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    expect((await db.query(`select 1 from public.links where project_id = $1 and kind = 'guards'`, [pid])).rowCount).toBe(1);
  });

  it('never swaps a key that names a real row, so a link meant for it stays on it', async () => {
    const real = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'Old mill', fields: {} }).select('id').single();
    const other = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'River', fields: {} }).select('id').single();
    const u = real.data!.id as string;
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Squat' }));
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
      thing(u, 'Look-alike'),
      { table: 'links', op: 'insert', row_id: randomUUID(), patch: { from_entity: other.data!.id, to_entity: u, kind: 'feeds' } },
    ] }));
    expect((await submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    const link = await db.query(`select to_entity from public.links where project_id = $1 and kind = 'feeds'`, [pid]);
    expect(link.rows).toEqual([{ to_entity: u }]);
  });

  it('works the same for crew, and an outsider cannot open a draft here', async () => {
    const s = await openSandbox(cast.jordan.client, me(cast.jordan), pid, j({ name: 'Crew pair' }));
    const a = randomUUID(); const b = randomUUID();
    await stageChanges(cast.jordan.client, me(cast.jordan), s.id, j({ changes: [
      thing(a, 'Net mender'), thing(b, 'Net shed'),
      { table: 'links', op: 'insert', row_id: randomUUID(), patch: { from_entity: a, to_entity: b, kind: 'works_in' } },
    ] }));
    expect((await submitSandbox(cast.jordan.client, me(cast.jordan), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    expect((await db.query(`select 1 from public.links where project_id = $1 and kind = 'works_in'`, [pid])).rowCount).toBe(1);
    const e = await refused(openSandbox(cast.riley.client, me(cast.riley), pid, j({ name: 'Nope' })));
    expect(e.status).toBe(404);
  });
});
