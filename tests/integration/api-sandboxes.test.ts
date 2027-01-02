import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import {
  abandonSandbox, decideSandbox, sandboxProject, getSandbox, listSandboxes, openSandbox, quickChange, sandboxVersions, shareSandbox,
  stageChanges, submitSandbox, unstageChange,
} from '@/lib/api/handlers/sandboxes';
import type { Principal } from '@/lib/api/principal';
import { resolveAgent } from '@/lib/api/session';
import { agentGate } from '@/lib/api/caller';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// The sandbox endpoints (BACKLOG 3.88 slice 12; build pack 10-13, 3.2), each handler run with the caller's own client, so
// row security and the sandbox_* functions decide. Sam owns the project, Jordan is confirmed crew who does not shape it,
// Riley is an outsider. An agent's requests carry a real token signed with the local stack's development secret.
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
const q = (s = '') => new URLSearchParams(s);
const idea = (label: string) => ({ table: 'project_items', op: 'insert', row_id: randomUUID(), patch: { kind: 'idea', label, fields: {} } });
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
async function agentOf(owner: Persona, name: string, scopes: string[], mode: 'review' | 'direct' = 'review') {
  const prefix = `cav_${Array.from(randomBytes(8), (b) => ALPHA[b % 36]).join('')}`;
  const token = `${prefix}_${randomBytes(32).toString('base64url')}`;
  const hash = createHash('sha256').update(token, 'utf8').digest('hex');
  const r = await owner.client.rpc('agent_register', { p_name: name, p_kind: 'api', p_prefix: prefix, p_hash: hash, p_days: 30 });
  expect(r.error).toBeNull();
  for (const scope of scopes) {
    const g = await owner.client.rpc('agent_grant', { p_agent: r.data as string, p_project: pid, p_scope: scope, p_apply_mode: mode });
    expect(g.error).toBeNull();
  }
  return resolveAgent(`Bearer ${token}`, deps);
}
async function labels(): Promise<string[]> {
  const r = await db.query(`select label from public.project_items where project_id = $1`, [pid]);
  return r.rows.map((x) => x.label as string);
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'Sandbox routes'));
});
// Each test starts under the caps: what one left open is abandoned, as the database's own role, before the next.
afterEach(async () => {
  await db.query(`update public.sandboxes set state = 'abandoned' where project_id = $1 and state in ('open', 'in_review')`, [pid]);
});
afterAll(async () => {
  await db.query(`delete from internal.api_meter where principal like 'a:%' or principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
  await destroyCast(cast);
  await db.end();
});

describe('a person’s sandbox', () => {
  it('opens, stages, lists with its counts, and applies what the person could write directly', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Try a scene' }));
    expect(s.tools).toEqual(['things']);
    const staged = await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [idea('Opening scene')] }));
    expect(staged.items).toHaveLength(1);
    expect(staged.items[0]).toMatchObject({ table: 'project_items', op: 'insert', status: 'staged' });
    expect(await labels()).not.toContain('Opening scene');
    const list = await listSandboxes(cast.sam.client, me(cast.sam), pid, q());
    expect(list.items.find((x) => x.id === s.id)?.counts).toEqual({ staged: 1, conflict: 0, applied: 0 });
    const receipt = await submitSandbox(cast.sam.client, me(cast.sam), s.id, j({ mode: 'apply' }));
    expect(receipt).toMatchObject({ ok: true, state: 'merged' });
    expect(receipt.applied).toHaveLength(1);
    expect(await labels()).toContain('Opening scene');
    const log = await db.query(`select source from public.project_events where sandbox_id = $1`, [s.id]);
    expect(log.rows.map((r) => r.source)).toContain('api');
  });

  it('takes a staged change back out, and gives the whole sandbox up', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Maybe' }));
    const staged = await stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [idea('Not this'), idea('Nor this')] }));
    await unstageChange(cast.sam.client, me(cast.sam), s.id, String(staged.items[0].id));
    expect((await getSandbox(cast.sam.client, me(cast.sam), s.id)).changes).toHaveLength(1);
    expect(await abandonSandbox(cast.sam.client, me(cast.sam), s.id)).toEqual({ state: 'abandoned' });
    expect(await labels()).not.toContain('Nor this');
  });

  it('refuses over 100 changes with 413, an unregistered table with 400, and a bad shape with 400', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Too much' }));
    const many = Array.from({ length: 101 }, (_, i) => idea(`n${i}`));
    expect((await refused(stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: many })))).status).toBe(413);
    const e = await refused(stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [{ table: 'budget_items', op: 'insert', row_id: randomUUID(), patch: {} }] })));
    expect([e.status, e.details.reason]).toEqual([400, 'bad_table']);
    expect((await refused(stageChanges(cast.sam.client, me(cast.sam), s.id, j({ changes: [{ op: 'insert' }] })))).status).toBe(400);
  });

  it('answers where rows stand in the log, to stage against', async () => {
    const row = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'Versioned', fields: {} }).select('id').single();
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Versions' }));
    const v = await sandboxVersions(cast.sam.client, me(cast.sam), s.id, j({ rows: [{ table: 'project_items', ids: [row.data!.id] }] }));
    expect(v.items).toEqual([{ table: 'project_items', id: row.data!.id, version: expect.any(Number) }]);
  });
});

describe('the quick change', () => {
  it('applies in one request and returns the receipt', async () => {
    const receipt = await quickChange(cast.sam.client, me(cast.sam), pid, j({ changes: [idea('Quick thing')] }));
    expect(receipt).toMatchObject({ ok: true, state: 'merged' });
    expect(await labels()).toContain('Quick thing');
  });

  it('a conflict is 409 with the stored conflict, and gives the sandbox up so it never fills the cap', async () => {
    const row = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'Before', fields: {} }).select('id').single();
    const id = row.data!.id;
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Read it first' }));
    const [{ version }] = (await sandboxVersions(cast.sam.client, me(cast.sam), s.id, j({ rows: [{ table: 'project_items', ids: [id] }] }))).items;
    await abandonSandbox(cast.sam.client, me(cast.sam), s.id);
    expect((await cast.sam.client.from('project_items').update({ label: 'Moved meanwhile' }).eq('id', id)).error).toBeNull();
    const e = await refused(quickChange(cast.sam.client, me(cast.sam), pid, j({ changes: [
      { table: 'project_items', op: 'update', row_id: id, base_event: version, base: { label: 'Before' }, patch: { label: 'Mine' } },
    ] })));
    expect([e.status, e.details.reason]).toEqual([409, 'conflict']);
    const conflicts = e.details.conflicts as Array<{ change_id: number; columns: Array<{ name: string; current: unknown; yours: unknown }> }>;
    expect(conflicts[0].columns[0]).toMatchObject({ name: 'label', current: 'Moved meanwhile', yours: 'Mine' });
    expect(e.details.sandbox_id).toBeUndefined();
    const open = await db.query(`select count(*)::int as n from public.sandboxes where project_id = $1 and name = 'quick' and state in ('open', 'in_review')`, [pid]);
    expect(open.rows[0].n).toBe(0);
  });
});

describe('review', () => {
  it('Jordan sends his draft for review; it lists in review, and Sam applies it as himself', async () => {
    const s = await openSandbox(cast.jordan.client, me(cast.jordan), pid, j({ name: 'Jordan’s idea' }));
    await stageChanges(cast.jordan.client, me(cast.jordan), s.id, j({ changes: [idea('Reviewed idea')] }));
    expect(await submitSandbox(cast.jordan.client, me(cast.jordan), s.id, j({ mode: 'review' }))).toMatchObject({ ok: true, state: 'in_review' });
    expect((await listSandboxes(cast.sam.client, me(cast.sam), pid, q('state=in_review'))).items.map((x) => x.id)).toContain(s.id);
    const receipt = await decideSandbox(cast.sam.client, me(cast.sam), s.id, j({ decision: 'apply' }));
    expect(receipt).toMatchObject({ ok: true, state: 'merged' });
    expect(await labels()).toContain('Reviewed idea');
  });

  it('turning down keeps the note and writes nothing', async () => {
    const s = await openSandbox(cast.jordan.client, me(cast.jordan), pid, j({ name: 'Turned down' }));
    await stageChanges(cast.jordan.client, me(cast.jordan), s.id, j({ changes: [idea('Never applied')] }));
    await submitSandbox(cast.jordan.client, me(cast.jordan), s.id, j({}));
    expect(await decideSandbox(cast.sam.client, me(cast.sam), s.id, j({ decision: 'reject', note: 'Not for this cut' }))).toMatchObject({ state: 'rejected' });
    const got = await getSandbox(cast.sam.client, me(cast.sam), s.id);
    expect([got.state, got.decision_note]).toEqual(['rejected', 'Not for this cut']);
    expect(await labels()).not.toContain('Never applied');
  });

  it('Riley, an outsider, gets 404 on every route', async () => {
    const s = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Private' }));
    const r = cast.riley;
    expect((await listSandboxes(r.client, me(r), pid, q())).items).toEqual([]);
    const all = [
      () => openSandbox(r.client, me(r), pid, j({ name: 'x' })),
      () => getSandbox(r.client, me(r), s.id),
      () => sandboxVersions(r.client, me(r), s.id, j({ rows: [{ table: 'project_items', ids: [] }] })),
      () => stageChanges(r.client, me(r), s.id, j({ changes: [idea('x')] })),
      () => unstageChange(r.client, me(r), s.id, '1'),
      () => shareSandbox(r.client, me(r), s.id, j({ shared: true })),
      () => submitSandbox(r.client, me(r), s.id, j({})),
      () => decideSandbox(r.client, me(r), s.id, j({ decision: 'apply' })),
      () => abandonSandbox(r.client, me(r), s.id),
      () => quickChange(r.client, me(r), pid, j({ changes: [idea('x')] })),
    ];
    for (const call of all) expect((await refused(call())).status).toBe(404);
  });
});

describe('an agent', () => {
  it('opens, stages and submits for review; lists only its own; may not share or decide', async () => {
    const { principal, client } = await agentOf(cast.sam, 'Notes bot', ['items.read', 'items.write']);
    const mine = await openSandbox(cast.sam.client, me(cast.sam), pid, j({ name: 'Sam’s own' }));
    const s = await openSandbox(client, principal, pid, j({ name: 'Agent draft' }));
    await stageChanges(client, principal, s.id, j({ changes: [idea('From the agent')] }));
    const list = await listSandboxes(client, principal, pid, q());
    expect(list.items.map((x) => x.id)).toEqual([s.id]);
    expect(list.items.map((x) => x.id)).not.toContain(mine.id);
    expect((await refused(shareSandbox(client, principal, s.id, j({ shared: true })))).details.reason).toBe('people_only');
    expect((await refused(decideSandbox(client, principal, s.id, j({ decision: 'apply' })))).details.reason).toBe('people_only');
    expect((await refused(quickChange(client, principal, pid, j({ changes: [idea('x')] })))).details.reason).toBe('people_only');
    const apply = await refused(submitSandbox(client, principal, s.id, j({ mode: 'apply' })));
    expect([apply.status, apply.details.reason]).toEqual([422, 'needs_review']);
    expect(await submitSandbox(client, principal, s.id, j({}))).toMatchObject({ state: 'in_review' });
    expect(await labels()).not.toContain('From the agent');
    const receipt = await decideSandbox(cast.sam.client, me(cast.sam), s.id, j({ decision: 'apply' }));
    expect(receipt.state).toBe('merged');
    expect(await labels()).toContain('From the agent');
  });

  it('loses its sandboxes once its grant on the project is taken back', async () => {
    const { principal, client } = await agentOf(cast.sam, 'Gone bot', ['items.read', 'items.write']);
    const s = await openSandbox(client, principal, pid, j({ name: 'Left behind' }));
    const aid = (principal as { agentId?: string }).agentId!;
    for (const scope of ['items.read', 'items.write']) {
      expect((await cast.sam.client.rpc('agent_ungrant', { p_agent: aid, p_project: pid, p_scope: scope })).error).toBeNull();
    }
    const gate = async () => agentGate(client, principal, 'sandbox.get', await sandboxProject(client, s.id));
    const e = await refused(gate());
    expect([403, 404]).toContain(e.status);
  });

  it('without a write grant cannot open one', async () => {
    const { principal, client } = await agentOf(cast.sam, 'Reader bot', ['items.read']);
    const e = await refused(openSandbox(client, principal, pid, j({ name: 'Nope' })));
    expect([e.status, e.details.reason]).toEqual([403, 'missing_scope']);
  });
});

describe('the meter', () => {
  it('counts each applied row as a write, not each staged one', async () => {
    const writes = async () => Number((await db.query(`select coalesce(sum(writes), 0) as n from internal.api_meter where principal = $1`, [`u:${cast.sam.id}`])).rows[0].n);
    const before = await writes();
    await quickChange(cast.sam.client, me(cast.sam), pid, j({ changes: [idea('m1'), idea('m2'), idea('m3')] }));
    expect((await writes()) - before).toBe(3);
  });
});
