import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { intakeKey } from '@/lib/intake/keys';
import { TABLE_SCOPES } from '@/lib/api/table-scopes';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// The per-table agent layer (BACKLOG 3.88 slice 9; migration 20261227020000_agent_scope). Every public RLS table has a
// restrictive rule: a person's request passes, an agent's passes only where its grant holds. Agent requests are played
// as PostgREST plays them (role authenticated, the owner's sub and a cav_agent claim), in rolled-back transactions.
let cast: Cast;
let projectId: string;
let otherProject: string;
let db: pg.Client;

async function register(p: Persona, name: string) {
  const prefix = `cav_${randomBytes(4).toString('hex')}`;
  const hash = createHash('sha256').update(randomBytes(32)).digest('hex');
  const r = await p.client.rpc('agent_register', { p_name: name, p_kind: 'mcp', p_prefix: prefix, p_hash: hash, p_days: 30 });
  expect(r.error).toBeNull();
  return r.data as string;
}
async function grant(p: Persona, agent: string, scope: string, pid = projectId) {
  const r = await p.client.rpc('agent_grant', { p_agent: agent, p_project: pid, p_scope: scope, p_apply_mode: 'review' });
  expect(r.error).toBeNull();
}
/** Run statements as the owner's agent (or the owner with agent = null) in one transaction, then roll back. */
async function as<T = Record<string, unknown>>(owner: Persona, agent: string | null, sql: string, params: unknown[] = []) {
  await db.query('begin');
  try {
    const claims: Record<string, unknown> = { sub: owner.id, role: 'authenticated' };
    if (agent) claims.cav_agent = agent;
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await db.query('set local role authenticated');
    return (await db.query(sql, params)).rows as T[];
  } finally {
    await db.query('rollback');
  }
}
const count = async (owner: Persona, agent: string | null, table: string, pid = projectId) =>
  (await as<{ n: number }>(owner, agent, `select count(*)::int as n from public.${table} where project_id = $1`, [pid]))[0].n;

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Agent scope'));
  ({ projectId: otherProject } = await createCrewedProject(cast, 'Agent scope, the other one'));
  for (const pid of [projectId, otherProject]) {
    const e = await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'a thing', fields: {} });
    expect(e.error).toBeNull();
  }
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('every table has a rule', () => {
  it('gives every public table with RLS an agent rule, and every mapped table but the self-keyed ones a read rule', async () => {
    const { rows } = await db.query<{ table: string; names: string[] }>(
      `select c.relname as table, array_remove(array_agg(p.policyname::text order by p.policyname::text), null) as names
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         left join pg_policies p on p.schemaname = 'public' and p.tablename = c.relname
                                 and p.permissive = 'RESTRICTIVE' and p.policyname like 'agent scope%'
        where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
        group by c.relname`);
    const bare = rows.filter((r) => r.names.length === 0).map((r) => r.table);
    expect(bare, 'tables with no agent rule: give each one in its own migration').toEqual([]);
    for (const r of rows) {
      const scope = (TABLE_SCOPES as Readonly<Record<string, { key: string } | undefined>>)[r.table];
      const want = scope
        ? scope.key === 'self'
          ? ['agent scope add', 'agent scope change', 'agent scope remove']
          : ['agent scope add', 'agent scope change', 'agent scope read', 'agent scope remove']
        : ['agent scope'];
      expect(r.names, r.table).toEqual(want);
    }
  });

  it('applies every rule to signed-in requests only, as a restriction', async () => {
    const { rows } = await db.query<{ roles: string; qual: string | null; with_check: string | null }>(
      `select roles::text, qual, with_check from pg_policies where schemaname = 'public' and policyname like 'agent scope%'`);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.roles).toBe('{authenticated}');
      // An add rule has only a check; every other rule has a using clause (and a change or FOR ALL rule both).
      expect(r.qual ?? r.with_check ?? '').toContain('current_agent()');
      if (r.with_check !== null) expect(r.with_check).toContain('current_agent()');
    }
  });
});

describe("a person's own request", () => {
  it('sees what it saw before, with no agent claim', async () => {
    expect(await count(cast.sam, null, 'project_items')).toBe(1);
    expect(await count(cast.jordan, null, 'project_items')).toBe(1);
    expect(await count(cast.riley, null, 'project_items')).toBe(0);
  });
});

describe("an agent's request", () => {
  it('reads a mapped table only on the project where it holds the scope', async () => {
    const a = await register(cast.sam, 'reader');
    expect(await count(cast.sam, a, 'project_items')).toBe(0);
    await grant(cast.sam, a, 'items.read');
    expect(await count(cast.sam, a, 'project_items')).toBe(1);
    expect(await count(cast.sam, a, 'project_items', otherProject)).toBe(0);
  });

  it('never reads more than its owner can', async () => {
    const a = await register(cast.riley, 'outsider');
    expect(await count(cast.riley, a, 'project_items')).toBe(0);
  });

  it('cannot write with a read grant, and can write with a write grant', async () => {
    const a = await register(cast.sam, 'writer');
    await grant(cast.sam, a, 'items.read');
    const insert = `insert into public.project_items (project_id, kind, label, fields) values ($1, 'idea', 'by an agent', '{}') returning id`;
    await expect(as(cast.sam, a, insert, [projectId])).rejects.toThrow(/row-level security/);
    await expect(as(cast.sam, a, `delete from public.project_items where project_id = $1 returning id`, [projectId])).resolves.toEqual([]);
    await grant(cast.sam, a, 'items.write');
    await expect(as(cast.sam, a, insert, [projectId])).resolves.toHaveLength(1);
  });

  it('is closed out of every table the map does not name', async () => {
    const a = await register(cast.sam, 'closed out');
    for (const s of ['project.read', 'items.read', 'items.write', 'script.read', 'library.read']) await grant(cast.sam, a, s);
    const own = (await as<{ n: number }>(cast.sam, null, `select count(*)::int as n from public.notifications where user_id = $1`, [cast.sam.id]))[0].n;
    const seen = (await as<{ n: number }>(cast.sam, a, `select count(*)::int as n from public.notifications where user_id = $1`, [cast.sam.id]))[0].n;
    expect(seen).toBe(0);
    expect(own).toBeGreaterThanOrEqual(0);
  });

  it('reads projects with project.read but never changes them', async () => {
    const a = await register(cast.sam, 'project reader');
    await grant(cast.sam, a, 'project.read');
    const rename = `update public.projects set title = 'renamed by an agent' where id = $1 returning id`;
    expect(await as(cast.sam, a, 'select id from public.projects where id = $1', [projectId])).toHaveLength(1);
    expect(await as(cast.sam, a, rename, [projectId])).toEqual([]);
    expect(await as(cast.sam, null, rename, [projectId])).toHaveLength(1);
  });

  it('reads its owner\'s own intake with intake.read, and the Sparks gate with it', async () => {
    const k = (await intakeKey(`an agent-visible note ${Date.now()}`))!;
    const r = await cast.sam.client.from('intake_items')
      .insert({ project_id: projectId, user_id: cast.sam.id, key: k.key, raw: k.raw, flags: k.flags, source: 'paste' });
    expect(r.error).toBeNull();
    const a = await register(cast.sam, 'sparks');
    const gate = async () => (await as<{ n: number }>(cast.sam, a, 'select count(*)::int as n from public.intake_gate'))[0].n;
    expect(await count(cast.sam, a, 'intake_items')).toBe(0);
    expect(await gate()).toBe(0);
    await grant(cast.sam, a, 'intake.read');
    expect(await count(cast.sam, a, 'intake_items')).toBe(1);
    expect(await gate()).toBe(1);
  });

  it('loses what it read when its owner can no longer hold the scope', async () => {
    const a = await register(cast.jordan, 'crew reader');
    await grant(cast.jordan, a, 'items.read');
    expect(await count(cast.jordan, a, 'project_items')).toBe(1);
    await db.query(`update public.projects set settings = coalesce(settings, '{}'::jsonb) || '{"agents":"off"}' where id = $1`, [projectId]);
    try {
      expect(await count(cast.jordan, a, 'project_items')).toBe(0);
      expect(await count(cast.jordan, null, 'project_items')).toBe(1);
    } finally {
      await db.query(`update public.projects set settings = settings - 'agents' where id = $1`, [projectId]);
    }
  });

  it('reads nothing once revoked', async () => {
    const a = await register(cast.sam, 'revoked');
    await grant(cast.sam, a, 'items.read');
    expect((await cast.sam.client.rpc('agent_revoke', { p_agent: a })).error).toBeNull();
    expect(await count(cast.sam, a, 'project_items')).toBe(0);
  });
});
