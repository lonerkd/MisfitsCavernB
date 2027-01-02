import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { openSandbox, sandboxVersions, stageChanges, submitSandbox } from '@/lib/api/handlers/sandboxes';
import type { Principal } from '@/lib/api/principal';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// A staged id inside JSON or a list (BACKLOG 3.88, slice 11; `20270102190000`): a thing's fields that name a thing the
// same draft adds take that thing's real id, at any depth, and inserts go in the order their references need. Sam owns
// the project, Jordan is crew, Riley an outsider.
let cast: Cast;
let pid: string;
let db: pg.Client;
const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const j = (v: unknown) => JSON.stringify(v);
const thing = (key: string, label: string, fields: Record<string, unknown> = {}) =>
  ({ table: 'project_items', op: 'insert', row_id: key, patch: { kind: 'idea', label, fields } });

async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
async function byLabel(label: string) {
  const r = await db.query(`select id, fields from public.project_items where project_id = $1 and label = $2`, [pid, label]);
  return r.rows as { id: string; fields: Record<string, unknown> }[];
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'Staged ids in JSON'));
});
afterEach(async () => {
  await db.query(`update public.sandboxes set state = 'abandoned' where project_id = $1 and state in ('open', 'in_review')`, [pid]);
});
afterAll(async () => {
  await db.query(`delete from internal.api_meter where principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
  await destroyCast(cast);
  await db.end();
});

describe("a thing's fields that name a thing the same draft adds", () => {
  it('take the real id at any depth, in lists and in objects, and leave other values and keys as written', async () => {
    const real = (await db.query(`insert into public.project_items (project_id, kind, label) values ($1, 'idea', 'Already here') returning id`, [pid])).rows[0].id as string;
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Family' }));
    const mother = randomUUID();
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
      thing(mother, 'Mother'),
      thing(randomUUID(), 'Daughter', { parent: mother.toUpperCase(), kin: [mother, real, 'cousin'], notes: { [mother]: { ref: mother } }, age: 9 }),
    ] }));
    expect((await submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    const [m] = await byLabel('Mother');
    const [d] = await byLabel('Daughter');
    expect(m.id).not.toBe(mother);
    expect(d.fields).toEqual({ parent: m.id, kin: [m.id, real, 'cousin'], notes: { [mother]: { ref: m.id } }, age: 9 });
  });

  it('applies a chain staged backwards in the order its references need', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Chain' }));
    const a = randomUUID(); const b = randomUUID();
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
      thing(randomUUID(), 'Chain C', { after: b }),
      { table: 'links', op: 'insert', row_id: randomUUID(), patch: { from_entity: b, to_entity: a, kind: 'follows' } },
      thing(b, 'Chain B', { after: a }),
      thing(a, 'Chain A'),
    ] }));
    expect((await submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    const [ra] = await byLabel('Chain A'); const [rb] = await byLabel('Chain B'); const [rc] = await byLabel('Chain C');
    expect(rb.fields).toEqual({ after: ra.id });
    expect(rc.fields).toEqual({ after: rb.id });
    const link = await db.query(`select from_entity, to_entity from public.links where project_id = $1 and kind = 'follows'`, [pid]);
    expect(link.rows).toEqual([{ from_entity: rb.id, to_entity: ra.id }]);
  });

  it("swaps an id inside an update's fields too, after the insert it names", async () => {
    const row = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'Old house', fields: {} }).select('id').single();
    const old = row.data!.id as string;
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Neighbour' }));
    const [{ version }] = (await sandboxVersions(cast.sam.client, me(cast.sam), s.id, j({ rows: [{ table: 'project_items', ids: [old] }] }))).items;
    const n = randomUUID();
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
      { table: 'project_items', op: 'update', row_id: old, base_event: version, base: { fields: {} }, patch: { fields: { next_door: [n] } } },
      thing(n, 'New neighbour'),
    ] }));
    expect((await submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    const [nn] = await byLabel('New neighbour');
    const r = await db.query(`select fields from public.project_items where id = $1`, [old]);
    expect(r.rows[0].fields).toEqual({ next_door: [nn.id] });
  });

  it('leaves a key named only inside a text field as written', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Text' }));
    const k = randomUUID();
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [thing(k, 'Named thing'), thing(randomUUID(), k)] }));
    expect((await submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    expect(await byLabel(k)).toHaveLength(1);
  });

  it('lets crew apply the same, and refuses an outsider', async () => {
    const s = await openSandbox(cast.jordan.client, me(cast.jordan), pid, j({ name: 'Crew pair' }));
    const a = randomUUID();
    await stageChanges(cast.jordan.client, me(cast.jordan), s.id, j({ changes: [
      thing(randomUUID(), 'Crew child', { of: [a] }), thing(a, 'Crew parent'),
    ] }));
    expect((await submitSandbox(cast.jordan.client, me(cast.jordan), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    const [p] = await byLabel('Crew parent'); const [c] = await byLabel('Crew child');
    expect(c.fields).toEqual({ of: [p.id] });
    const e = await refused(openSandbox(cast.riley.client, me(cast.riley), pid, j({ name: 'Outsider' })));
    expect(e.status).toBe(404);
  });
});
