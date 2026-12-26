import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Agent reads (BACKLOG 3.88 slice 10 P10a; migration 20261227040000_agent_reads). An agent's request is played the way
// PostgREST plays it: role authenticated with the owner's id and a cav_agent claim, in a rolled-back transaction.
let cast: Cast;
let projectId: string;
let otherProject: string;
let db: pg.Client;

async function register(p: Persona, name: string, days = 30) {
  const prefix = `cav_${randomBytes(4).toString('hex')}`;
  const hash = createHash('sha256').update(randomBytes(32)).digest('hex');
  const r = await p.client.rpc('agent_register', { p_name: name, p_kind: 'mcp', p_prefix: prefix, p_hash: hash, p_days: days });
  expect(r.error).toBeNull();
  return r.data as string;
}
async function grant(p: Persona, agent: string, scope: string, pid = projectId) {
  const r = await p.client.rpc('agent_grant', { p_agent: agent, p_project: pid, p_scope: scope, p_apply_mode: 'review' });
  expect(r.error).toBeNull();
}
async function asAgent<T = Record<string, unknown>>(owner: Persona, agent: string | null, sql: string, params: unknown[] = []) {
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
const whoami = async (owner: Persona, agent: string | null) =>
  (await asAgent<{ w: Record<string, unknown> | null }>(owner, agent, 'select public.agent_whoami() as w'))[0].w;
async function setAgents(value: string | null, pid = projectId) {
  await db.query(
    `update public.projects set settings = case when $2::text is null then coalesce(settings, '{}'::jsonb) - 'agents'
       else coalesce(settings, '{}'::jsonb) || jsonb_build_object('agents', $2::text) end where id = $1`,
    [pid, value],
  );
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Agent reads'));
  ({ projectId: otherProject } = await createCrewedProject(cast, 'Agent reads, the other one'));
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('agent_whoami', () => {
  it('whoami_is_null_for_a_person', async () => {
    expect(await whoami(cast.sam, null)).toBeNull();
  });

  it('whoami_lists_only_this_agents_grants', async () => {
    const a = await register(cast.sam, 'Notes bot');
    const b = await register(cast.sam, 'Script bot');
    await grant(cast.sam, a, 'items.read');
    await grant(cast.sam, a, 'project.read', otherProject);
    await grant(cast.sam, b, 'script.read');
    const wa = await whoami(cast.sam, a);
    expect(wa).toMatchObject({ id: a, name: 'Notes bot', kind: 'mcp' });
    expect(wa!.grants).toEqual(expect.arrayContaining([
      { project_id: projectId, scope: 'items.read', apply_mode: 'review' },
      { project_id: otherProject, scope: 'project.read', apply_mode: 'review' },
    ]));
    expect(wa!.grants).toHaveLength(2);
    expect((await whoami(cast.sam, b))!.grants).toEqual([{ project_id: projectId, scope: 'script.read', apply_mode: 'review' }]);
    // Another person's agent id under Sam's account is nobody.
    const j = await register(cast.jordan, 'Jordan bot');
    expect(await whoami(cast.sam, j)).toBeNull();
  });

  it('whoami_drops_grants_on_projects_switched_off', async () => {
    const a = await register(cast.sam, 'Off bot');
    await grant(cast.sam, a, 'items.read');
    await grant(cast.sam, a, 'items.read', otherProject);
    await setAgents('off', otherProject);
    try {
      expect((await whoami(cast.sam, a))!.grants).toEqual([{ project_id: projectId, scope: 'items.read', apply_mode: 'review' }]);
    } finally {
      await setAgents(null, otherProject);
    }
  });

  it('whoami_is_null_for_revoked_and_expired', async () => {
    const r = await register(cast.sam, 'Revoked bot');
    expect((await cast.sam.client.rpc('agent_revoke', { p_agent: r })).error).toBeNull();
    expect(await whoami(cast.sam, r)).toBeNull();
    const e = await register(cast.sam, 'Expired bot', 1);
    await db.query(`update public.agents set created_at = now() - interval '2 days', expires_at = now() - interval '1 day' where id = $1`, [e]);
    expect(await whoami(cast.sam, e)).toBeNull();
  });

  it('unknown_policy_value_fails_closed', async () => {
    const a = await register(cast.sam, 'Odd policy bot');
    await grant(cast.sam, a, 'items.read', otherProject);
    await setAgents('Off', otherProject);
    try {
      expect((await whoami(cast.sam, a))!.grants).toEqual([]);
    } finally {
      await setAgents(null, otherProject);
    }
  });
});

describe('project_agents', () => {
  it('project_agents_creator_sees_member_agent_names', async () => {
    const j = await register(cast.jordan, 'Jordan notes');
    await grant(cast.jordan, j, 'items.read');
    await grant(cast.jordan, j, 'project.read');
    const r = await cast.sam.client.rpc('project_agents', { p_project: projectId });
    expect(r.error).toBeNull();
    const row = (r.data ?? []).find((x) => x.agent_id === j);
    expect(row).toMatchObject({ agent_name: 'Jordan notes', owner_id: cast.jordan.id, owner_username: cast.jordan.username,
      scopes: ['items.read', 'project.read'], apply_modes: ['review'], live: true });
  });

  it('project_agents_empty_for_jordan_and_riley', async () => {
    for (const p of [cast.jordan, cast.riley]) {
      const r = await p.client.rpc('project_agents', { p_project: projectId });
      expect(r.error).toBeNull();
      expect(r.data).toEqual([]);
    }
  });

  it('project_agents_refuses_agent_requests', async () => {
    const a = await register(cast.sam, 'Lister bot');
    await grant(cast.sam, a, 'project.read');
    expect(await asAgent(cast.sam, a, 'select * from public.project_agents($1)', [projectId])).toEqual([]);
    expect((await asAgent(cast.sam, null, 'select agent_id from public.project_agents($1)', [projectId])).length).toBeGreaterThan(0);
  });

  it('project_agents_never_returns_token_columns', async () => {
    const { rows } = await db.query<{ cols: string }>(
      `select pg_get_function_result(p.oid) as cols from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'project_agents'`);
    expect(rows[0].cols).toBe('TABLE(agent_id uuid, agent_name text, owner_id uuid, owner_username text, scopes text[], apply_modes text[], last_used_at timestamp with time zone, live boolean)');
  });

  it('neither function is callable signed out', async () => {
    const { rows } = await db.query<{ proname: string; anon: boolean }>(
      `select p.proname, has_function_privilege('anon', p.oid, 'execute') as anon from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('agent_whoami', 'project_agents')`);
    expect(rows.map((r) => r.anon)).toEqual([false, false]);
  });
});

