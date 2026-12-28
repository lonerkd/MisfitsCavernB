import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Json } from '@/lib/supabase/database.types';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Sandboxes, part two (BACKLOG 3.88 slice 11b; migration 20261228000700_sandboxes_submit). Submit applies or sends to
// review; a person who shapes the project decides; a conflict or a refused row writes nothing. Every write runs as the
// caller under their own row security, and the event log names the sandbox.
let cast: Cast;
let projectId: string;
let db: pg.Client;

type Sandbox = { id: string; state: string };
type Result = { ok: boolean; state?: string; conflicts?: { kind: string; columns: { name: string }[] }[];
  applied?: { op: string; row_id: string }[] };

const open = async (p: Persona) => {
  const r = await p.client.rpc('sandbox_open', { p_project: projectId, p_name: 'a try', p_tools: ['things'] });
  expect(r.error).toBeNull();
  return r.data as Sandbox;
};
const stage = async (p: Persona, sandbox: string, changes: unknown[]) => {
  const r = await p.client.rpc('sandbox_stage', { p_sandbox: sandbox, p_changes: changes as Json });
  expect(r.error).toBeNull();
};
const submit = (p: Persona, sandbox: string, mode: 'apply' | 'review') =>
  p.client.rpc('sandbox_submit', { p_sandbox: sandbox, p_mode: mode });
const decide = (p: Persona, sandbox: string, decision: 'apply' | 'reject', note?: string) =>
  p.client.rpc('sandbox_decide', { p_sandbox: sandbox, p_decision: decision, p_note: note });
const ins = (label: string) => ({ table: 'project_items', op: 'insert', row_id: randomUUID(), patch: { kind: 'idea', label, fields: {} } });
async function item(label: string) {
  const r = await cast.sam.client.from('project_items').insert({ project_id: projectId, kind: 'idea', label, fields: {} }).select('id').single();
  expect(r.error).toBeNull();
  return r.data!.id as string;
}
const version = async (p: Persona, sandbox: string, id: string) => {
  const r = await p.client.rpc('sandbox_versions', { p_sandbox: sandbox, p_table: 'project_items', p_ids: [id] });
  expect(r.error).toBeNull();
  return (r.data as { version: number }[])[0].version;
};
const labelOf = async (id: string) =>
  (await db.query<{ label: string | null }>('select label from public.project_items where id = $1', [id])).rows[0]?.label ?? null;

async function register(p: Persona) {
  const prefix = `cav_${randomBytes(4).toString('hex')}`;
  const hash = createHash('sha256').update(randomBytes(32)).digest('hex');
  const r = await p.client.rpc('agent_register', { p_name: 'stager', p_kind: 'mcp', p_prefix: prefix, p_hash: hash, p_days: 30 });
  expect(r.error).toBeNull();
  return r.data as string;
}
async function grant(p: Persona, agent: string, scope: string, mode: 'review' | 'direct') {
  const r = await p.client.rpc('agent_grant', { p_agent: agent, p_project: projectId, p_scope: scope, p_apply_mode: mode });
  expect(r.error).toBeNull();
}
/** Statements as `owner`'s agent, in one transaction, rolled back; a refusal must be the block's last statement. */
async function asAgent<T>(owner: Persona, agent: string, fn: (q: (sql: string, params?: unknown[]) => Promise<T[]>) => Promise<unknown>) {
  await db.query('begin');
  try {
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: owner.id, role: 'authenticated', cav_agent: agent })]);
    await db.query('set local role authenticated');
    return await fn(async (sql, params = []) => (await db.query(sql, params)).rows as T[]);
  } finally {
    await db.query('rollback');
  }
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Sandbox submits'));
});
afterEach(async () => {
  await db.query(`update public.sandboxes set state = 'abandoned' where project_id = $1 and state in ('open', 'in_review')`, [projectId]);
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('apply', () => {
  it("writes the owner's changes as the owner, logged with the sandbox", async () => {
    const target = await item('Opening');
    const s = await open(cast.sam);
    const v = await version(cast.sam, s.id, target);
    await stage(cast.sam, s.id, [ins('A new idea'), { table: 'project_items', op: 'update', row_id: target, base_event: v, patch: { label: 'Cold open' } }]);
    const r = await submit(cast.sam, s.id, 'apply');
    expect(r.error).toBeNull();
    const out = r.data as Result;
    expect(out.ok).toBe(true);
    expect(out.applied?.map((a) => a.op)).toEqual(['insert', 'update']);
    expect(await labelOf(target)).toBe('Cold open');
    expect(await labelOf(out.applied![0].row_id)).toBe('A new idea');
    const logged = await db.query('select count(*)::int as n from public.project_events where sandbox_id = $1', [s.id]);
    expect(logged.rows[0].n).toBe(2);
    const state = await db.query('select state from public.sandboxes where id = $1', [s.id]);
    expect(state.rows[0].state).toBe('merged');
  });

  it('applies over a change to another column, and stops on one to the same column, writing nothing', async () => {
    const target = await item('Stable');
    const s = await open(cast.sam);
    const v = await version(cast.sam, s.id, target);
    // Someone else moves the row's sort order: a label change still applies.
    expect((await cast.jordan.client.from('project_items').update({ sort_order: 7 }).eq('id', target)).error).toBeNull();
    await stage(cast.sam, s.id, [{ table: 'project_items', op: 'update', row_id: target, base_event: v, patch: { label: 'Merged' } }]);
    expect((await submit(cast.sam, s.id, 'apply')).data).toMatchObject({ ok: true });
    expect(await labelOf(target)).toBe('Merged');

    const t = await open(cast.sam);
    const w = await version(cast.sam, t.id, target);
    expect((await cast.jordan.client.from('project_items').update({ label: 'Theirs' }).eq('id', target)).error).toBeNull();
    const fresh = ins('Should not land');
    await stage(cast.sam, t.id, [fresh, { table: 'project_items', op: 'update', row_id: target, base_event: w, patch: { label: 'Mine' } }]);
    const out = (await submit(cast.sam, t.id, 'apply')).data as Result;
    expect(out.ok).toBe(false);
    expect(out.conflicts?.[0]).toMatchObject({ kind: 'changed', columns: [{ name: 'label', current: 'Theirs', yours: 'Mine' }] });
    expect(await labelOf(target)).toBe('Theirs');
    const leaked = await db.query("select count(*)::int as n from public.project_items where label = 'Should not land'");
    expect(leaked.rows[0].n).toBe(0);

    // Read again and staged again, the change replaces the conflicted one and applies; the sandbox is then closed.
    const again = await version(cast.sam, t.id, target);
    await stage(cast.sam, t.id, [{ table: 'project_items', op: 'update', row_id: target, base_event: again, patch: { label: 'Mine after all' } }]);
    expect((await submit(cast.sam, t.id, 'apply')).data).toMatchObject({ ok: true, state: 'merged' });
    expect(await labelOf(target)).toBe('Mine after all');
    expect((await cast.sam.client.rpc('sandbox_abandon', { p_sandbox: t.id })).error?.message).toBe('bad_state');
  });

  it('writes nothing when a row is refused, and names it', async () => {
    const s = await open(cast.sam);
    await stage(cast.sam, s.id, [ins('First'), { table: 'project_items', op: 'delete', row_id: randomUUID(), base_event: 0 }]);
    const out = (await submit(cast.sam, s.id, 'apply')).data as Result;
    expect(out).toMatchObject({ ok: false, conflicts: [{ kind: 'not_permitted' }] });
    const leaked = await db.query("select count(*)::int as n from public.project_items where project_id = $1 and label = 'First'", [projectId]);
    expect(leaked.rows[0].n).toBe(0);
  });
});

describe('review', () => {
  it('lets a person who shapes the project apply or reject, and nobody else', async () => {
    const s = await open(cast.jordan);
    await stage(cast.jordan, s.id, [ins('Reviewed idea')]);
    expect((await submit(cast.jordan, s.id, 'review')).data).toMatchObject({ ok: true, state: 'in_review' });
    expect((await decide(cast.riley, s.id, 'apply')).error?.message).toBe('not_found');
    expect((await submit(cast.jordan, s.id, 'apply')).error?.message).toBe('bad_state');
    const out = (await decide(cast.sam, s.id, 'apply')).data as Result;
    expect(out.ok).toBe(true);
    expect(await labelOf(out.applied![0].row_id)).toBe('Reviewed idea');
    const by = await db.query('select decided_by from public.sandboxes where id = $1', [s.id]);
    expect(by.rows[0].decided_by).toBe(cast.sam.id);

    const t = await open(cast.jordan);
    await stage(cast.jordan, t.id, [ins('Turned down')]);
    await submit(cast.jordan, t.id, 'review');
    expect((await decide(cast.sam, t.id, 'reject', 'Not this one')).data).toMatchObject({ ok: true, state: 'rejected' });
    const row = await db.query('select state, decision_note from public.sandboxes where id = $1', [t.id]);
    expect(row.rows[0]).toEqual({ state: 'rejected', decision_note: 'Not this one' });
  });

  it('never lets an outsider submit', async () => {
    const s = await open(cast.sam);
    await stage(cast.sam, s.id, [ins('Private')]);
    expect((await submit(cast.riley, s.id, 'apply')).error?.message).toBe('not_found');
  });
});

describe("an agent's submit", () => {
  it('needs a direct grant and no delete to apply; otherwise it goes to review', async () => {
    const a = await register(cast.sam);
    await grant(cast.sam, a, 'items.read', 'review');
    await grant(cast.sam, a, 'items.write', 'review');
    await asAgent<{ id: string; r: Result }>(cast.sam, a, async (q) => {
      const [s] = await q(`select id from public.sandbox_open($1, 'agent', '{things}')`, [projectId]);
      await q(`select public.sandbox_stage($1, $2::jsonb)`, [s.id, JSON.stringify([ins('By an agent')])]);
      await expect(q(`select public.sandbox_submit($1, 'apply')`, [s.id])).rejects.toThrow(/needs_review/);
    });
    await grant(cast.sam, a, 'items.write', 'direct');
    await asAgent<{ id: string; r: Result }>(cast.sam, a, async (q) => {
      const [s] = await q(`select id from public.sandbox_open($1, 'agent', '{things}')`, [projectId]);
      await q(`select public.sandbox_stage($1, $2::jsonb)`, [s.id, JSON.stringify([ins('Applied by an agent')])]);
      const [{ r }] = await q(`select public.sandbox_submit($1, 'apply') as r`, [s.id]);
      expect(r.ok).toBe(true);
      const [e] = await q(`select count(*)::int as id from public.project_items where label = 'Applied by an agent'`);
      expect(Number(e.id)).toBe(1);
    });
  });

  it('is refused once its agent is revoked', async () => {
    const a = await register(cast.sam);
    await grant(cast.sam, a, 'items.write', 'direct');
    const opened = await asAgent<{ id: string }>(cast.sam, a, async (q) => {
      const [s] = await q(`select id from public.sandbox_open($1, 'agent', '{things}')`, [projectId]);
      await db.query('commit');      // keep the sandbox past this block
      await db.query('begin');
      return s.id;
    }) as string;
    expect((await cast.sam.client.rpc('agent_revoke', { p_agent: a })).error).toBeNull();
    await asAgent(cast.sam, a, async (q) => {
      await expect(q(`select public.sandbox_stage($1, $2::jsonb)`, [opened, JSON.stringify([ins('Too late')])])).rejects.toThrow(/not_found/);
    });
  });
});

describe('the record', () => {
  it('keeps the values read only for patched columns, and refuses one that is not an object', async () => {
    const target = await item('Base');
    const s = await open(cast.sam);
    await stage(cast.sam, s.id, [{ table: 'project_items', op: 'update', row_id: target, base_event: 0, patch: { label: 'x' }, base: { label: 'Base', fields: {} } }]);
    const row = await db.query('select base from public.sandbox_changes where sandbox_id = $1', [s.id]);
    expect(row.rows[0].base).toEqual({ label: 'Base' });
    await expect(db.query(`update public.sandbox_changes set base = '[1]'::jsonb where sandbox_id = $1`, [s.id])).rejects.toThrow(/sandbox_changes_base_check/);
    const made = await cast.sam.client.rpc('sandbox_stage', { p_sandbox: s.id, p_changes: [
      { table: 'project_items', op: 'update', row_id: target, base_event: 999999999, patch: { label: 'y' } }] as Json });
    expect(made.error?.message).toBe('bad_version');
  });
});
