import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { getSandbox, openSandbox, rebaseSandbox, sandboxVersions, stageChanges, submitSandbox } from '@/lib/api/handlers/sandboxes';
import type { Principal } from '@/lib/api/principal';
import type { Json } from '@/lib/supabase/database.types';
import { resolveAgent } from '@/lib/api/session';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Bringing a sandbox up to date (BACKLOG 3.88, slice 11's rebase; `20270102031500_sandbox_rebase`). Sam owns the
// project, Jordan is confirmed crew who does not shape it, Riley is an outsider. A change whose row moved only in other
// columns moves forward and then applies; a real conflict is marked with the values at stake and nothing is written.
let cast: Cast;
let pid: string;
let db: pg.Client;

const SECRET = process.env.SUPABASE_TEST_JWT_SECRET || 'super-secret-jwt-token-with-at-least-32-characters-long';
const env = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_TEST_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.SUPABASE_TEST_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_TEST_SERVICE_KEY,
};
const deps = { env, key: { alg: 'HS256' as const, secret: SECRET }, flagEnv: 'local' as const };
const ALPHA = 'abcdefghijklmnopqrstuvwxyz0123456789';
const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const j = (v: unknown) => JSON.stringify(v);

async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
async function agentOf(owner: Persona, scopes: string[]) {
  const prefix = `cav_${Array.from(randomBytes(8), (b) => ALPHA[b % 36]).join('')}`;
  const token = `${prefix}_${randomBytes(32).toString('base64url')}`;
  const hash = createHash('sha256').update(token, 'utf8').digest('hex');
  const r = await owner.client.rpc('agent_register', { p_name: 'Rebaser', p_kind: 'api', p_prefix: prefix, p_hash: hash, p_days: 30 });
  expect(r.error).toBeNull();
  for (const scope of scopes) {
    const g = await owner.client.rpc('agent_grant', { p_agent: r.data as string, p_project: pid, p_scope: scope, p_apply_mode: 'review' });
    expect(g.error).toBeNull();
  }
  return resolveAgent(`Bearer ${token}`, deps);
}
/** A thing of Sam's, and a sandbox of Sam's renaming it, read at its current version. */
async function staged(label: string) {
  const row = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label, fields: {} }).select('id').single();
  expect(row.error).toBeNull();
  const id = row.data!.id as string;
  const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Rename it' }));
  const [{ version }] = (await sandboxVersions(cast.sam.client, me(cast.sam), s.id, j({ rows: [{ table: 'project_items', ids: [id] }] }))).items;
  await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
    { table: 'project_items', op: 'update', row_id: id, base_event: version, base: { label }, patch: { label: `${label}, renamed` } },
  ] }));
  return { id, sid: s.id, version };
}
const baseOf = async (sid: string) => (await db.query(`select base_event, status from public.sandbox_changes where sandbox_id = $1`, [sid])).rows[0];

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'Sandbox rebase'));
});
afterEach(async () => {
  await db.query(`update public.sandboxes set state = 'abandoned' where project_id = $1 and state in ('open', 'in_review')`, [pid]);
});
afterAll(async () => {
  await db.query(`delete from internal.api_meter where principal like 'a:%' or principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
  await destroyCast(cast);
  await db.end();
});

describe('bringing a sandbox up to date', () => {
  it('moves a change forward when its row moved only in other fields, and then it applies cleanly', async () => {
    const { id, sid, version } = await staged('Harbour');
    expect((await cast.sam.client.from('project_items').update({ sort_order: 7 }).eq('id', id)).error).toBeNull();
    const r = await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect(r).toMatchObject({ sandbox_id: sid, state: 'open', moved: 1, conflicts: [] });
    const after = await baseOf(sid);
    expect(Number(after.base_event)).toBeGreaterThan(version);
    expect(after.status).toBe('staged');
    const again = await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect(again.moved).toBe(0);
    const applied = await submitSandbox(cast.sam.client, me(cast.sam), sid, j({ mode: 'apply' }));
    expect(applied.state).toBe('merged');
    const row = await db.query(`select label, sort_order from public.project_items where id = $1`, [id]);
    expect(row.rows[0]).toMatchObject({ label: 'Harbour, renamed', sort_order: 7 });
  });

  it('marks a real conflict with the values at stake, moves nothing and writes nothing', async () => {
    const { id, sid, version } = await staged('Lighthouse');
    expect((await cast.sam.client.from('project_items').update({ label: 'Lighthouse at dusk' }).eq('id', id)).error).toBeNull();
    const r = await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect(r.moved).toBe(0);
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0]).toMatchObject({ kind: 'changed', columns: [{ name: 'label', base: 'Lighthouse', current: 'Lighthouse at dusk', yours: 'Lighthouse, renamed' }] });
    const after = await baseOf(sid);
    expect([Number(after.base_event), after.status]).toEqual([version, 'conflict']);
    const view = await getSandbox(cast.sam.client, me(cast.sam), sid);
    expect(view.changes[0].status).toBe('conflict');
    expect((await db.query(`select label from public.project_items where id = $1`, [id])).rows[0].label).toBe('Lighthouse at dusk');
  });

  it('clears an old conflict mark once the change is clean again', async () => {
    const { id, sid } = await staged('Pier');
    expect((await cast.sam.client.from('project_items').update({ label: 'Pier, wet' }).eq('id', id)).error).toBeNull();
    await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect((await baseOf(sid)).status).toBe('conflict');
    // Restaged on a fresh read, then the row moves in another field only: up to date again, and staged.
    const [{ version }] = (await sandboxVersions(cast.sam.client, me(cast.sam), sid, j({ rows: [{ table: 'project_items', ids: [id] }] }))).items;
    await stageChanges(cast.sam.client, me(cast.sam), sid, j({ changes: [
      { table: 'project_items', op: 'update', row_id: id, base_event: version, base: { label: 'Pier, wet' }, patch: { label: 'Pier, dry' } },
    ] }));
    expect((await cast.sam.client.from('project_items').update({ sort_order: 3 }).eq('id', id)).error).toBeNull();
    const r = await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect([r.moved, r.conflicts.length]).toEqual([1, 0]);
    expect((await baseOf(sid)).status).toBe('staged');
  });

  it('clears a mark the check no longer finds, and says so', async () => {
    const { sid } = await staged('Slipway');
    await db.query(`update public.sandbox_changes set status = 'conflict', conflict = '{"kind":"changed","columns":["label"]}' where sandbox_id = $1`, [sid]);
    const r = await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect([r.moved, r.cleared, r.conflicts.length]).toEqual([0, 1, 0]);
    expect((await baseOf(sid)).status).toBe('staged');
  });

  it('keeps a mark only an apply can find, and counts as activity on the draft', async () => {
    const { sid } = await staged('Jetty');
    // As an apply would leave it: the row's own CHECK refused the value.
    await db.query(`update public.sandbox_changes set status = 'conflict', conflict = '{"kind":"invalid","columns":[]}' where sandbox_id = $1`, [sid]);
    await db.query(`update public.sandboxes set expires_at = now() + interval '1 day' where id = $1`, [sid]);
    const r = await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect([r.moved, r.cleared, r.conflicts.length]).toEqual([0, 0, 0]);
    expect((await baseOf(sid)).status).toBe('conflict');
    const left = await db.query(`select expires_at > now() + interval '13 days' as pushed from public.sandboxes where id = $1`, [sid]);
    expect(left.rows[0].pushed).toBe(true);
  });

  it('is its owner’s alone: crew and an outsider get not found, and a closed sandbox is refused', async () => {
    const { sid } = await staged('Quay');
    for (const p of [cast.jordan, cast.riley]) {
      const e = await refused(rebaseSandbox(p.client, me(p), sid));
      expect(e.status).toBe(404);
    }
    await submitSandbox(cast.sam.client, me(cast.sam), sid, j({ mode: 'review' }));
    const e = await refused(rebaseSandbox(cast.sam.client, me(cast.sam), sid));
    expect([e.status, e.details.reason]).toEqual([400, 'bad_state']);
  });

  it('lets an agent bring its own sandbox up to date, and not its owner’s', async () => {
    const a = await agentOf(cast.sam, ['items.read', 'items.write']);
    const row = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'Cove', fields: {} }).select('id').single();
    const id = row.data!.id as string;
    const s = await openSandbox(a.client, a.principal, pid, j({ name: 'Agent rename' }));
    const [{ version }] = (await sandboxVersions(a.client, a.principal, s.id, j({ rows: [{ table: 'project_items', ids: [id] }] }))).items;
    await stageChanges(a.client, a.principal, s.id, j({ changes: [
      { table: 'project_items', op: 'update', row_id: id, base_event: version, base: { label: 'Cove' }, patch: { label: 'Cove, at night' } },
    ] }));
    expect((await cast.sam.client.from('project_items').update({ sort_order: 9 }).eq('id', id)).error).toBeNull();
    expect((await rebaseSandbox(a.client, a.principal, s.id)).moved).toBe(1);
    const mine = await staged('Bay');
    const e = await refused(rebaseSandbox(a.client, a.principal, mine.sid));
    expect(e.status).toBe(404);
  });
});

describe('merging a thing’s fields key by key', () => {
  async function fieldsDraft(fields: { [k: string]: Json }, yours: { [k: string]: Json }) {
    const row = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'Fields', fields }).select('id').single();
    expect(row.error).toBeNull();
    const id = row.data!.id as string;
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Fields' }));
    const [{ version }] = (await sandboxVersions(cast.sam.client, me(cast.sam), s.id, j({ rows: [{ table: 'project_items', ids: [id] }] }))).items;
    await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [
      { table: 'project_items', op: 'update', row_id: id, base_event: version, base: { fields }, patch: { fields: yours } },
    ] }));
    return { id, sid: s.id };
  }

  it('merges edits to different keys, then applies both', async () => {
    const { id, sid } = await fieldsDraft({ mood: 'calm', place: 'dock' }, { mood: 'tense', place: 'dock' });
    expect((await cast.sam.client.from('project_items').update({ fields: { mood: 'calm', place: 'pier', time: 'dusk' } }).eq('id', id)).error).toBeNull();
    const r = await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect([r.merged, r.conflicts.length]).toEqual([1, 0]);
    expect((await baseOf(sid)).status).toBe('staged');
    expect((await submitSandbox(cast.sam.client, me(cast.sam), sid, j({ mode: 'apply' }))).state).toBe('merged');
    const row = await db.query(`select fields from public.project_items where id = $1`, [id]);
    expect(row.rows[0].fields).toEqual({ mood: 'tense', place: 'pier', time: 'dusk' });
  });

  it('keeps a clash where both sides changed the same key, and writes nothing', async () => {
    const { id, sid } = await fieldsDraft({ mood: 'calm' }, { mood: 'tense' });
    expect((await cast.sam.client.from('project_items').update({ fields: { mood: 'bright' } }).eq('id', id)).error).toBeNull();
    const r = await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect([r.merged, r.conflicts.length]).toEqual([0, 1]);
    expect(r.conflicts[0]).toMatchObject({ kind: 'changed', columns: [{ name: 'fields', current: { mood: 'bright' }, yours: { mood: 'tense' } }] });
    expect((await baseOf(sid)).status).toBe('conflict');
    expect((await db.query(`select fields from public.project_items where id = $1`, [id])).rows[0].fields).toEqual({ mood: 'bright' });
  });

  it('merges for crew on a thing they may edit, and tells a cleared key from a null one', async () => {
    const row = await cast.jordan.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'Crew fields', fields: { a: '1', b: '2' } }).select('id').single();
    expect(row.error).toBeNull();
    const id = row.data!.id as string;
    const s = await openSandbox(cast.jordan.client, me(cast.jordan), pid, j({ name: 'Crew fields' }));
    const [{ version }] = (await sandboxVersions(cast.jordan.client, me(cast.jordan), s.id, j({ rows: [{ table: 'project_items', ids: [id] }] }))).items;
    await stageChanges(cast.jordan.client, me(cast.jordan), s.id, j({ changes: [
      { table: 'project_items', op: 'update', row_id: id, base_event: version, base: { fields: { a: '1', b: '2' } }, patch: { fields: { b: '2' } } },
    ] }));
    expect((await cast.sam.client.from('project_items').update({ fields: { a: '1', b: null } }).eq('id', id)).error).toBeNull();
    const r = await rebaseSandbox(cast.jordan.client, me(cast.jordan), s.id);
    expect([r.merged, r.conflicts.length]).toEqual([1, 0]);
    expect((await submitSandbox(cast.jordan.client, me(cast.jordan), s.id, j({ mode: 'apply' }))).state).toBe('merged');
    expect((await db.query(`select fields from public.project_items where id = $1`, [id])).rows[0].fields).toEqual({ b: null });
  });

  // `20270102190000`: the merge goes inside a field both sides changed, and a list of plain values merges as a set.
  async function rebasedTo(fields: { [k: string]: Json }, yours: { [k: string]: Json }, now: { [k: string]: Json }) {
    const { id, sid } = await fieldsDraft(fields, yours);
    expect((await cast.sam.client.from('project_items').update({ fields: now }).eq('id', id)).error).toBeNull();
    return { id, sid, r: await rebaseSandbox(cast.sam.client, me(cast.sam), sid) };
  }

  it('merges inside a field both sides changed, then applies', async () => {
    const { id, sid, r } = await rebasedTo({ look: { hair: 'short', coat: 'grey' } }, { look: { hair: 'long', coat: 'grey' } },
                                           { look: { hair: 'short', coat: 'red' } });
    expect([r.merged, r.conflicts.length]).toEqual([1, 0]);
    expect((await submitSandbox(cast.sam.client, me(cast.sam), sid, j({ mode: 'apply' }))).state).toBe('merged');
    expect((await db.query(`select fields from public.project_items where id = $1`, [id])).rows[0].fields)
      .toEqual({ look: { hair: 'long', coat: 'red' } });
  });

  it('merges a list of plain values as a set: both sides add, both sides remove', async () => {
    const { id, sid, r } = await rebasedTo({ props: ['lamp', 'rope'] }, { props: ['lamp', 'rope', 'net'] }, { props: ['rope', 'oar'] });
    expect([r.merged, r.conflicts.length]).toEqual([1, 0]);
    expect((await submitSandbox(cast.sam.client, me(cast.sam), sid, j({ mode: 'apply' }))).state).toBe('merged');
    expect((await db.query(`select fields from public.project_items where id = $1`, [id])).rows[0].fields).toEqual({ props: ['rope', 'oar', 'net'] });
  });

  it('keeps a clash for the same value inside a field, a list with repeats and a list of objects', async () => {
    for (const [base, yours, now] of [
      [{ look: { hair: 'short' } }, { look: { hair: 'long' } }, { look: { hair: 'shaved' } }],
      [{ tags: ['a', 'a'] }, { tags: ['a', 'a', 'b'] }, { tags: ['a'] }],
      [{ beats: [{ n: 1 }] }, { beats: [{ n: 1 }, { n: 2 }] }, { beats: [] }],
    ] as Array<[{ [k: string]: Json }, { [k: string]: Json }, { [k: string]: Json }]>) {
      await db.query(`delete from internal.api_meter where principal = $1`, [`u:${cast.sam.id}`]);   // three drafts in one test
      const { r } = await rebasedTo(base, yours, now);
      expect([r.merged, r.conflicts.length]).toEqual([0, 1]);
    }
  });

  it('merges nothing for a plain text field', async () => {
    await db.query(`delete from internal.api_meter where principal = $1`, [`u:${cast.sam.id}`]);
    const { id, sid } = await staged('Reef');
    expect((await cast.sam.client.from('project_items').update({ label: 'Reef at low tide' }).eq('id', id)).error).toBeNull();
    const r = await rebaseSandbox(cast.sam.client, me(cast.sam), sid);
    expect([r.merged, r.conflicts.length]).toEqual([0, 1]);
  });
});
