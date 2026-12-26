import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { addItems, forgetLegacyBefore, listItems, removeItem, setItemState } from '@/lib/api/handlers/intake';
import { type Principal } from '@/lib/api/principal';
import { intakeKey } from '@/lib/intake/keys';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// The Sparks list and dismiss / restore (BACKLOG 3.88, build pack slice 4, P4b). The handlers run with each persona's
// own client, so RLS, the gate's moment (intake_gate) and the meter decide every answer.
let cast: Cast;
let projectId: string;
let db: pg.Client;
let legacy: string;

const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const uniq = (s: string) => `${s} ${Date.now()} ${Math.random()}`;
const keep = async (p: Persona, raw: string, source = 'paste') => {
  const r = await addItems(p.client, me(p), projectId, JSON.stringify({ items: [raw], source }));
  return (r.added[0] ?? r.repeats[0]).id;
};
const sparks = (p: Persona, params = '') => listItems(p.client, me(p), projectId, new URLSearchParams(`view=sparks&${params}`));
const all = (p: Persona, params = '') => listItems(p.client, me(p), projectId, new URLSearchParams(`view=all&${params}`));
const patch = (p: Persona, id: string, body: unknown, pid = projectId) =>
  setItemState(p.client, me(p), pid, id, typeof body === 'string' ? body : JSON.stringify(body));
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
/** A row as Capture writes it: no source named, so the column default decides. */
async function captureRow(p: Persona, raw: string) {
  const k = (await intakeKey(raw))!;
  const r = await p.client.from('intake_items')
    .insert({ project_id: projectId, user_id: p.id, key: k.key, raw: k.raw, flags: k.flags }).select('id').single();
  expect(r.error).toBeNull();
  return r.data!.id;
}
async function thing() {
  const r = await db.query(`insert into public.entities (id, project_id, kind, label) values (gen_random_uuid(), $1, 'note', 'a thing') returning id`, [projectId]);
  return r.rows[0].id as string;
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Sparks list'));
  legacy = (await db.query(`select legacy_before from public.intake_gate`)).rows[0].legacy_before.toISOString();
  forgetLegacyBefore();
});
afterEach(async () => {
  await db.query(`delete from internal.api_meter where principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('the Sparks view', () => {
  it('leaves out the rows Capture writes, and lists what the spark field keeps', async () => {
    const captured = await captureRow(cast.sam, uniq('a captured note'));
    const spark = await keep(cast.sam, uniq('a spark'));
    const ids = (await sparks(cast.sam)).items.map((i) => i.id);
    expect(ids).toContain(spark);
    expect(ids).not.toContain(captured);
    expect((await all(cast.sam)).items.map((i) => i.id)).toEqual(expect.arrayContaining([spark, captured]));
  });

  it("leaves out paste rows made before the gate, and keeps later ones and other sources at any time", async () => {
    const old = await keep(cast.sam, uniq('an old paste'));
    const oldShare = await keep(cast.sam, uniq('an old share'), 'share');
    const before = new Date(Date.parse(legacy) - 60_000).toISOString();
    await db.query(`update public.intake_items set created_at = $1 where id = any($2)`, [before, [old, oldShare]]);
    const recent = await keep(cast.sam, uniq('a recent paste'));
    const ids = (await sparks(cast.sam, 'limit=200')).items.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining([recent, oldShare]));
    expect(ids).not.toContain(old);
  });

  it('reads a promoted spark whose thing is gone as kept, and says it was promoted', async () => {
    const id = await keep(cast.sam, uniq('promoted then removed'));
    const t = await thing();
    await db.query(`update public.intake_items set state = 'promoted', promoted_item = $1 where id = $2`, [t, id]);
    const live = (await sparks(cast.sam, 'state=promoted')).items.find((i) => i.id === id);
    expect(live).toMatchObject({ effective_state: 'promoted', was_promoted: false });
    expect((await sparks(cast.sam)).items.map((i) => i.id)).not.toContain(id);

    await db.query(`delete from public.entities where id = $1`, [t]);
    const kept = (await sparks(cast.sam)).items.find((i) => i.id === id);
    expect(kept).toMatchObject({ state: 'promoted', promoted_item: null, effective_state: 'kept', was_promoted: true });
    expect((await sparks(cast.sam, 'state=promoted')).items.map((i) => i.id)).not.toContain(id);
  });

  it('pages exactly with its rules applied', async () => {
    const mine: string[] = [];
    for (let i = 0; i < 3; i++) mine.push(await keep(cast.jordan, uniq(`paged ${i}`)));
    await captureRow(cast.jordan, uniq('captured among them'));
    const first = await sparks(cast.jordan, 'limit=2');
    expect(first.items).toHaveLength(2);
    expect(first.next).not.toBeNull();
    const second = await sparks(cast.jordan, `limit=2&cursor=${encodeURIComponent(first.next!)}`);
    const seen = [...first.items, ...second.items].map((i) => i.id);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).toEqual(expect.arrayContaining(mine));
    expect(seen.every((id) => mine.includes(id))).toBe(true);
  });

  it('refuses a view it does not know', async () => {
    expect((await refused(listItems(cast.sam.client, me(cast.sam), projectId, new URLSearchParams('view=mine')))).details)
      .toMatchObject({ path: 'view' });
  });
});

describe('dismiss and restore', () => {
  it('dismisses, then restores, and the list follows', async () => {
    const id = await keep(cast.sam, uniq('to dismiss'));
    const d = await patch(cast.sam, id, { state: 'dismissed' });
    expect([d.state, d.effective_state]).toEqual(['dismissed', 'dismissed']);
    expect((await sparks(cast.sam)).items.map((i) => i.id)).not.toContain(id);
    expect((await sparks(cast.sam, 'state=dismissed')).items.map((i) => i.id)).toContain(id);
    const k = await patch(cast.sam, id, { state: 'kept' });
    expect(k.state).toBe('kept');
    expect((await sparks(cast.sam)).items.map((i) => i.id)).toContain(id);
  });

  it('writes nothing when the state is already that', async () => {
    const id = await keep(cast.sam, uniq('already kept'));
    const before = (await db.query(`select updated_at from public.intake_items where id = $1`, [id])).rows[0].updated_at;
    await new Promise((r) => setTimeout(r, 20));
    await patch(cast.sam, id, { state: 'kept' });
    const after = (await db.query(`select updated_at from public.intake_items where id = $1`, [id])).rows[0].updated_at;
    expect(after.getTime()).toBe(before.getTime());
  });

  it('refuses promotion here, and a restore of a spark whose thing is still in the project', async () => {
    const id = await keep(cast.sam, uniq('live promoted'));
    expect((await refused(patch(cast.sam, id, { state: 'promoted' }))).details).toEqual({ reason: 'bad_state', path: 'state' });
    const t = await thing();
    await db.query(`update public.intake_items set state = 'promoted', promoted_item = $1 where id = $2`, [t, id]);
    expect((await refused(patch(cast.sam, id, { state: 'dismissed' }))).details).toEqual({ reason: 'promoted', path: 'state' });
    expect((await refused(patch(cast.sam, id, { state: 'kept' }))).details).toEqual({ reason: 'promoted', path: 'state' });
  });

  it('names an unknown field and a body that is not JSON', async () => {
    const id = await keep(cast.sam, uniq('bad bodies'));
    expect((await refused(patch(cast.sam, id, { state: 'kept', extra: 1 }))).details).toEqual({ reason: 'unknown_field', path: 'extra' });
    expect((await refused(patch(cast.sam, id, 'not json'))).details).toEqual({ reason: 'not_json' });
  });

  it("is a 404 for someone else's item and for an outsider", async () => {
    const id = await keep(cast.sam, uniq('sam only'));
    expect((await refused(patch(cast.jordan, id, { state: 'dismissed' }))).status).toBe(404);
    expect((await refused(patch(cast.riley, id, { state: 'dismissed' }))).status).toBe(404);
    expect((await refused(patch(cast.sam, id, { state: 'dismissed' }, crypto.randomUUID()))).status).toBe(404);
    const still = await db.query(`select state from public.intake_items where id = $1`, [id]);
    expect(still.rows[0].state).toBe('kept');
  });

  it('keeps a dismissed spark as a repeat, and deleting it frees the text', async () => {
    const raw = uniq('dismissed then again');
    const id = await keep(cast.sam, raw);
    await patch(cast.sam, id, { state: 'dismissed' });
    const again = await addItems(cast.sam.client, me(cast.sam), projectId, JSON.stringify({ items: [raw], source: 'paste' }));
    expect(again.repeats.map((r) => r.id)).toEqual([id]);
    await removeItem(cast.sam.client, me(cast.sam), projectId, id);
    const fresh = await addItems(cast.sam.client, me(cast.sam), projectId, JSON.stringify({ items: [raw], source: 'paste' }));
    expect(fresh.added).toHaveLength(1);
  });
});
