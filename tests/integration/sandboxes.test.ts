import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Json } from '@/lib/supabase/database.types';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Sandboxes, part one (BACKLOG 3.88 slice 11a; migration 20261228000600_sandboxes). A sandbox belongs to the tools it
// was opened for; a staged change touches only those tools' tables and the columns a person may write; caps hold per
// tool under the project cap; owner, crew and outsider each see only what they should. Nothing staged reaches the
// project's own tables. Agent requests are played as PostgREST plays them, in rolled-back transactions.
let cast: Cast;
let projectId: string;
let db: pg.Client;

async function register(p: Persona, name: string) {
  const prefix = `cav_${randomBytes(4).toString('hex')}`;
  const hash = createHash('sha256').update(randomBytes(32)).digest('hex');
  const r = await p.client.rpc('agent_register', { p_name: name, p_kind: 'mcp', p_prefix: prefix, p_hash: hash, p_days: 30 });
  expect(r.error).toBeNull();
  return r.data as string;
}
async function grant(p: Persona, agent: string, scope: string) {
  const r = await p.client.rpc('agent_grant', { p_agent: agent, p_project: projectId, p_scope: scope, p_apply_mode: 'review' });
  expect(r.error).toBeNull();
}
/** Statements as `owner` (with `agent`'s claim when given), in one transaction, rolled back. */
async function as<T = Record<string, unknown>>(owner: Persona, agent: string | null, fn: (q: (sql: string, params?: unknown[]) => Promise<T[]>) => Promise<unknown>) {
  await db.query('begin');
  try {
    const claims: Record<string, unknown> = { sub: owner.id, role: 'authenticated' };
    if (agent) claims.cav_agent = agent;
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await db.query('set local role authenticated');
    return await fn(async (sql, params = []) => (await db.query(sql, params)).rows as T[]);
  } finally {
    await db.query('rollback');
  }
}
const open = (p: Persona, tools: string[] = ['things'], name = 'try a thing') =>
  p.client.rpc('sandbox_open', { p_project: projectId, p_name: name, p_tools: tools });
const stage = (p: Persona, sandbox: string, changes: unknown[]) =>
  p.client.rpc('sandbox_stage', { p_sandbox: sandbox, p_changes: changes as Json });
const ins = (label = 'staged idea') =>
  ({ table: 'project_items', op: 'insert', row_id: randomUUID(), patch: { kind: 'idea', label, fields: {} } });

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Sandboxes'));
});
// Each test starts under the caps: what one test left open is abandoned (as the database's own role) before the next.
afterEach(async () => {
  await db.query(`update public.sandboxes set state = 'abandoned' where project_id = $1 and state = 'open'`, [projectId]);
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('opening', () => {
  it('opens for a known tool, and refuses an unknown one, a blank name and an outsider', async () => {
    const ok = await open(cast.sam);
    expect(ok.error).toBeNull();
    expect(ok.data).toMatchObject({ project_id: projectId, owner_id: cast.sam.id, state: 'open', tools: ['things'], shared: false });
    expect((await open(cast.sam, ['nope'])).error?.message).toBe('bad_tool');
    expect((await open(cast.sam, [])).error?.message).toBe('bad_tool');
    expect((await open(cast.sam, ['things'], '   ')).error?.message).toBe('bad_name');
    expect((await open(cast.riley)).error?.message).toBe('not_found');
  });

  it('holds the per-tool cap', async () => {
    // Jordan starts clean on this project; the tool's default cap is five open sandboxes.
    for (let i = 0; i < 5; i++) expect((await open(cast.jordan)).error).toBeNull();
    expect((await open(cast.jordan)).error?.message).toBe('sandbox_limit');
    const mine = await cast.jordan.client.from('sandboxes').select('id').eq('project_id', projectId).eq('state', 'open');
    for (const s of mine.data ?? []) expect((await cast.jordan.client.rpc('sandbox_abandon', { p_sandbox: s.id })).error).toBeNull();
    expect((await open(cast.jordan)).error).toBeNull();
  });
});

describe('staging', () => {
  it('stages an insert and folds an update into it, and nothing reaches the project', async () => {
    const s = (await open(cast.sam)).data as { id: string };
    const c = ins();
    const first = await stage(cast.sam, s.id, [c]);
    expect(first.error).toBeNull();
    expect(first.data).toHaveLength(1);
    const again = await stage(cast.sam, s.id, [{ table: 'project_items', op: 'update', row_id: c.row_id, base_event: 0, patch: { label: 'renamed' } }]);
    expect(again.error).toBeNull();
    expect((again.data as { op: string; patch: Record<string, unknown> }[])[0]).toMatchObject({ op: 'insert', patch: { kind: 'idea', label: 'renamed' } });
    const live = await cast.sam.client.from('project_items').select('id').eq('id', c.row_id);
    expect(live.data).toEqual([]);
    // Insert then delete leaves nothing staged.
    expect((await stage(cast.sam, s.id, [{ table: 'project_items', op: 'delete', row_id: c.row_id, base_event: 0 }])).error).toBeNull();
    const left = await cast.sam.client.from('sandbox_changes').select('id').eq('sandbox_id', s.id);
    expect(left.data).toEqual([]);
  });

  it('refuses a table outside its tools, a column a person cannot write, and a malformed change', async () => {
    const s = (await open(cast.sam)).data as { id: string };
    const bad = async (change: unknown) => (await stage(cast.sam, s.id, [change])).error?.message;
    expect(await bad({ table: 'scripts', op: 'insert', row_id: randomUUID(), patch: { title: 'x' } })).toBe('bad_table');
    expect(await bad({ ...ins(), patch: { kind: 'idea', label: 'x', created_by: cast.riley.id } })).toBe('bad_column');
    expect(await bad({ ...ins(), patch: { project_id: projectId } })).toBe('bad_column');
    expect(await bad({ table: 'project_items', op: 'update', row_id: randomUUID(), base_event: 0, patch: { kind: 'note' } })).toBe('bad_column');
    expect(await bad({ table: 'project_items', op: 'update', row_id: randomUUID(), patch: { label: 'no base' } })).toBe('bad_op');
    expect(await bad({ table: 'project_items', op: 'truncate', row_id: randomUUID() })).toBe('bad_op');
    expect(await bad({ table: 'project_items', row_id: randomUUID(), patch: { label: 'no op' } })).toBe('bad_op');
    expect(await bad({ ...ins(), row_id: 'not-a-uuid' })).toBe('bad_op');
    expect((await stage(cast.sam, s.id, [])).error?.message).toBe('bad_op');
  });

  it('lets only its owner stage, and not after it is abandoned', async () => {
    const s = (await open(cast.sam)).data as { id: string };
    expect((await stage(cast.jordan, s.id, [ins()])).error?.message).toBe('not_found');
    expect((await stage(cast.riley, s.id, [ins()])).error?.message).toBe('not_found');
    expect((await cast.sam.client.rpc('sandbox_abandon', { p_sandbox: s.id })).error).toBeNull();
    expect((await stage(cast.sam, s.id, [ins()])).error?.message).toBe('bad_state');
  });

  it('never lets anyone write the tables directly', async () => {
    const s = (await open(cast.sam)).data as { id: string };
    const direct = await cast.sam.client.from('sandbox_changes')
      .insert({ sandbox_id: s.id, table_name: 'project_items', row_id: randomUUID(), op: 'insert', patch: {} });
    expect(direct.error).not.toBeNull();
    const flip = await cast.sam.client.from('sandboxes').update({ state: 'merged' }).eq('id', s.id).select();
    expect(flip.error ?? flip.data?.length === 0).toBeTruthy();
  });
});

describe('who sees a sandbox', () => {
  it('is private to its owner until shared, then visible to people who shape the project, never to an outsider', async () => {
    const s = (await open(cast.sam)).data as { id: string };
    expect((await stage(cast.sam, s.id, [ins()])).error).toBeNull();
    const seen = async (p: Persona) => (await p.client.from('sandboxes').select('id').eq('id', s.id)).data?.length ?? 0;
    const changes = async (p: Persona) => (await p.client.from('sandbox_changes').select('id').eq('sandbox_id', s.id)).data?.length ?? 0;
    expect([await seen(cast.sam), await seen(cast.jordan), await seen(cast.riley)]).toEqual([1, 0, 0]);
    expect((await cast.sam.client.rpc('sandbox_share', { p_sandbox: s.id, p_shared: true })).error).toBeNull();
    expect([await seen(cast.jordan), await changes(cast.jordan)]).toEqual([1, 1]);   // Jordan is crew who shapes
    expect([await seen(cast.riley), await changes(cast.riley)]).toEqual([0, 0]);
    expect((await cast.jordan.client.rpc('sandbox_share', { p_sandbox: s.id, p_shared: false })).error?.message).toBe('not_found');
  });
});

describe("an agent's sandbox", () => {
  it('needs the write scope of every table of its tools, and sees only its own', async () => {
    const a = await register(cast.sam, 'stager');
    await grant(cast.sam, a, 'items.read');
    await as(cast.sam, a, async (q) => {
      await expect(q(`select public.sandbox_open($1, 'agent work', '{things}')`, [projectId])).rejects.toThrow(/missing_scope/);
    });
    await grant(cast.sam, a, 'items.write');
    const mine = (await open(cast.sam)).data as { id: string };   // Sam's own, as a person
    await as<{ id: string; agent_id: string; n: number }>(cast.sam, a, async (q) => {
      const [s] = await q(`select * from public.sandbox_open($1, 'agent work', '{things}')`, [projectId]);
      expect(s.agent_id).toBe(a);
      const visible = await q(`select id from public.sandboxes where project_id = $1`, [projectId]);
      expect(visible.map((r) => r.id)).toEqual([s.id]);      // not Sam's own
      const [n] = await q(`select count(*)::int as n from public.sandbox_stage($1, $2::jsonb)`, [s.id, JSON.stringify([ins()])]);
      expect(n.n).toBe(1);
      // A refused call aborts the transaction, so each refusal is the last statement of its block.
      await expect(q(`select public.sandbox_stage($1, $2::jsonb)`, [mine.id, JSON.stringify([ins()])])).rejects.toThrow(/not_found/);
    });
    await as(cast.sam, a, async (q) => {
      await expect(q(`select public.sandbox_share($1, true)`, [mine.id])).rejects.toThrow(/not_allowed/);
    });
  });
});

describe('the registry', () => {
  it('never lets a sandbox write a column a person cannot', async () => {
    const { rows } = await db.query<{ table_name: string; column_name: string; insertable: boolean; updatable: boolean; ins: boolean; upd: boolean }>(`
      select c.table_name, c.column_name, c.insertable, c.updatable,
             has_column_privilege('authenticated', format('public.%I', c.table_name), c.column_name, 'INSERT') as ins,
             has_column_privilege('authenticated', format('public.%I', c.table_name), c.column_name, 'UPDATE') as upd
        from internal.api_columns c`);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      if (r.insertable) expect(r.ins, `${r.table_name}.${r.column_name} insert`).toBe(true);
      if (r.updatable) expect(r.upd, `${r.table_name}.${r.column_name} update`).toBe(true);
    }
  });

  it('gives every registered table a tool', async () => {
    const { rows } = await db.query(`select table_name from internal.api_tables t
      where not exists (select 1 from internal.sandbox_tools s where s.tool = t.tool)`);
    expect(rows).toEqual([]);
  });
});
