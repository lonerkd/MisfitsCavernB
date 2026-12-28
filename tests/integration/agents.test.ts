import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, createCast, createPersona, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Agents and grants, the core (BACKLOG 3.88 slice 9; migration 20261227000500_agents). An agent's request is played
// here the way PostgREST plays it: role authenticated with the owner's id and a cav_agent claim in request.jwt.claims,
// in a rolled-back transaction, so no token is signed and no secret is read. Slice 10 mints real sessions.
let cast: Cast;
let projectId: string;
let db: pg.Client;

function secret() {
  const prefix = `cav_${randomBytes(4).toString('hex')}`;
  const hash = createHash('sha256').update(randomBytes(32)).digest('hex');
  return { prefix, hash };
}
async function register(p: Persona, name = 'helper', days = 30) {
  const s = secret();
  const r = await p.client.rpc('agent_register', { p_name: name, p_kind: 'mcp', p_prefix: s.prefix, p_hash: s.hash, p_days: days });
  return { ...r, hash: s.hash };
}
async function grant(p: Persona, agent: string, scope: string, mode: 'review' | 'direct' = 'review', pid = projectId) {
  return p.client.rpc('agent_grant', { p_agent: agent, p_project: pid, p_scope: scope, p_apply_mode: mode });
}
/** Run one statement as the owner's agent (or as the owner with agent = null), then roll back. */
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
const can = async (owner: Persona, agent: string | null, scope: string, pid = projectId) =>
  (await asAgent<{ ok: boolean }>(owner, agent, 'select public.agent_can($1, $2) as ok', [pid, scope]))[0].ok;
async function setJordanRole(role: 'contributor' | 'viewer') {
  expect((await cast.sam.client.from('project_crew').update({ role }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
}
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
  ({ projectId } = await createCrewedProject(cast, 'Agents'));
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('agents', () => {
  it('an owner sees their agent but never its token hash; nobody else sees it at all', async () => {
    const r = await register(cast.sam, 'reader');
    expect(r.error).toBeNull();
    const mine = await cast.sam.client.from('agents').select('id, name, kind, token_prefix, expires_at').eq('id', r.data!);
    expect(mine.data).toHaveLength(1);
    expect((await cast.sam.client.from('agents').select('token_hash').eq('id', r.data!)).error).not.toBeNull();
    expect((await cast.jordan.client.from('agents').select('id').eq('id', r.data!)).data).toEqual([]);
    expect((await cast.sam.client.from('agents').insert({ name: 'x', token_prefix: 'cav_aaaaaaaa', token_hash: 'a'.repeat(64), expires_at: new Date().toISOString() } as never)).error).not.toBeNull();
  });

  it('refuses the eleventh live agent; a revoked one makes room', async () => {
    const p = await createPersona('agents-ten');
    try {
      const ids: string[] = [];
      for (let i = 0; i < 10; i++) {
        const r = await register(p, `a${i}`);
        expect(r.error, String(i)).toBeNull();
        ids.push(r.data!);
      }
      const over = await register(p, 'eleven');
      expect(over.error?.message).toContain('agent_limit');
      expect((await p.client.rpc('agent_revoke', { p_agent: ids[0] })).error).toBeNull();
      expect((await register(p, 'eleven')).error).toBeNull();
    } finally {
      await destroyCast({ p });
    }
  });

  it('caps an agent at 90 days and refuses a bad name or kind', async () => {
    const r = await register(cast.sam, 'long', 400);
    const row = await db.query(`select expires_at - created_at as ttl from public.agents where id = $1`, [r.data]);
    expect(row.rows[0].ttl.days).toBe(90);
    const s = secret();
    expect((await cast.sam.client.rpc('agent_register', { p_name: '   ', p_kind: 'mcp', p_prefix: s.prefix, p_hash: s.hash, p_days: 30 })).error).not.toBeNull();
    expect((await cast.sam.client.rpc('agent_register', { p_name: 'x', p_kind: 'robot', p_prefix: s.prefix, p_hash: s.hash, p_days: 30 })).error).not.toBeNull();
  });
});

describe('grants', () => {
  it('an outsider cannot grant onto someone else’s project', async () => {
    const a = (await register(cast.riley, 'outside')).data!;
    expect((await grant(cast.riley, a, 'items.read')).error?.code).toBe('P0002');
  });

  it('a member grants what any member may, by default (members)', async () => {
    await setAgents(null);
    const a = (await register(cast.jordan, 'crew helper')).data!;
    expect((await grant(cast.jordan, a, 'items.read')).error).toBeNull();
    expect(await can(cast.jordan, a, 'items.read')).toBe(true);
  });

  it('a member cannot grant a scope that needs a capability they lack, or a shaper-only one', async () => {
    await setJordanRole('viewer');
    try {
      const caps = await cast.jordan.client.rpc('my_capabilities', { pid: projectId });
      expect((caps.data as unknown as string[] | null) ?? []).not.toContain('budget.write');
      const a = (await register(cast.jordan, 'no budget')).data!;
      expect((await grant(cast.jordan, a, 'budget.write')).error?.code).toBe('42501');
      expect((await grant(cast.jordan, a, 'events.read')).error?.code).toBe('42501');
      expect((await grant(cast.jordan, a, 'nothing.read')).error?.code).toBe('22023');
    } finally {
      await setJordanRole('contributor');
    }
  });

  it('a grant is checked again each time it is used: owner-only later, or a member demoted, cuts it', async () => {
    const a = (await register(cast.jordan, 'later rules')).data!;
    expect((await grant(cast.jordan, a, 'events.read')).error).toBeNull();
    expect((await grant(cast.jordan, a, 'items.read')).error).toBeNull();
    expect(await can(cast.jordan, a, 'events.read')).toBe(true);
    await setJordanRole('viewer');
    try {
      expect(await can(cast.jordan, a, 'events.read')).toBe(false);
      expect(await can(cast.jordan, a, 'items.read')).toBe(true);
    } finally {
      await setJordanRole('contributor');
    }
    try {
      await setAgents('owner');
      expect(await can(cast.jordan, a, 'items.read')).toBe(false);
    } finally {
      await setAgents(null);
    }
    expect(await can(cast.jordan, a, 'items.read')).toBe(true);
  });

  it('only the project’s creator lets an agent skip review', async () => {
    const j = (await register(cast.jordan, 'direct crew')).data!;
    expect((await grant(cast.jordan, j, 'items.write', 'direct')).error?.message).toContain('direct_needs_owner');
    const s = (await register(cast.sam, 'direct owner')).data!;
    expect((await grant(cast.sam, s, 'items.write', 'direct')).error).toBeNull();
  });

  it('a write scope brings its read scope', async () => {
    const a = (await register(cast.sam, 'writer')).data!;
    expect((await grant(cast.sam, a, 'script.write')).error).toBeNull();
    const rows = await cast.sam.client.from('agent_grants').select('scope, apply_mode').eq('agent_id', a).order('scope');
    expect(rows.data).toEqual([{ scope: 'script.read', apply_mode: 'review' }, { scope: 'script.write', apply_mode: 'review' }]);
  });

  it('agents off refuses grants and blanks every check; an unknown value fails closed', async () => {
    const a = (await register(cast.sam, 'off')).data!;
    expect((await grant(cast.sam, a, 'items.read')).error).toBeNull();
    try {
      for (const v of ['off', 'Off', 'maybe']) {
        await setAgents(v);
        expect((await grant(cast.sam, a, 'project.read')).error?.message, v).toContain('agents_off');
        expect(await can(cast.sam, a, 'items.read'), v).toBe(false);
      }
    } finally {
      await setAgents(null);
    }
    expect(await can(cast.sam, a, 'items.read')).toBe(true);
  });

  it('owner-only: crew cannot grant, the creator can', async () => {
    try {
      await setAgents('owner');
      const j = (await register(cast.jordan, 'crew under owner-only')).data!;
      expect((await grant(cast.jordan, j, 'items.read')).error?.message).toContain('agents_off');
      const s = (await register(cast.sam, 'owner under owner-only')).data!;
      expect((await grant(cast.sam, s, 'items.read')).error).toBeNull();
    } finally {
      await setAgents(null);
    }
  });

  it('the creator sees every agent granted onto their project; the agent’s owner sees their own; others nothing', async () => {
    const j = (await register(cast.jordan, 'visible to sam')).data!;
    expect((await grant(cast.jordan, j, 'items.read')).error).toBeNull();
    expect((await cast.sam.client.from('agent_grants').select('scope').eq('agent_id', j)).data).toHaveLength(1);
    expect((await cast.jordan.client.from('agent_grants').select('scope').eq('agent_id', j)).data).toHaveLength(1);
    expect((await cast.riley.client.from('agent_grants').select('scope').eq('agent_id', j)).data).toEqual([]);
    expect((await cast.jordan.client.from('agent_grants').insert({ agent_id: j, project_id: projectId, scope: 'budget.read' })).error).not.toBeNull();
  });

  it('a grant is taken back by the agent’s owner or the project’s creator only', async () => {
    const j = (await register(cast.jordan, 'ungrant me')).data!;
    expect((await grant(cast.jordan, j, 'items.read')).error).toBeNull();
    await cast.riley.client.rpc('agent_ungrant', { p_agent: j, p_project: projectId, p_scope: 'items.read' });
    expect(await can(cast.jordan, j, 'items.read')).toBe(true);
    await cast.sam.client.rpc('agent_ungrant', { p_agent: j, p_project: projectId, p_scope: 'items.read' });
    expect(await can(cast.jordan, j, 'items.read')).toBe(false);
  });
});

describe('the checks', () => {
  it('a person passes every check; an agent passes only its own live grants', async () => {
    expect(await can(cast.sam, null, 'budget.write')).toBe(true);
    const a = (await register(cast.sam, 'scoped')).data!;
    expect((await grant(cast.sam, a, 'items.read')).error).toBeNull();
    expect(await can(cast.sam, a, 'items.read')).toBe(true);
    expect(await can(cast.sam, a, 'budget.read')).toBe(false);
    // Another person cannot use Sam's agent id as their own.
    expect(await can(cast.jordan, a, 'items.read')).toBe(false);
  });

  it('a revoked or expired agent passes nothing', async () => {
    const r = (await register(cast.sam, 'revoked')).data!;
    await grant(cast.sam, r, 'items.read');
    expect((await cast.sam.client.rpc('agent_revoke', { p_agent: r })).error).toBeNull();
    expect(await can(cast.sam, r, 'items.read')).toBe(false);
    const e = (await register(cast.sam, 'expired')).data!;
    await grant(cast.sam, e, 'items.read');
    await db.query(`update public.agents set created_at = now() - interval '2 days', expires_at = now() - interval '1 day' where id = $1`, [e]);
    expect(await can(cast.sam, e, 'items.read')).toBe(false);
  });

  it('a crew member removed from the project takes their agents’ access with them', async () => {
    const p = await createPersona('agents-leaver');
    try {
      expect((await cast.sam.client.from('project_crew').insert({ project_id: projectId, user_id: p.id, craft: 'Gaffer', status: 'confirmed' })).error).toBeNull();
      const a = (await register(p, 'leaver')).data!;
      expect((await grant(p, a, 'items.read')).error).toBeNull();
      expect(await can(p, a, 'items.read')).toBe(true);
      expect((await cast.sam.client.from('project_crew').delete().eq('project_id', projectId).eq('user_id', p.id)).error).toBeNull();
      expect(await can(p, a, 'items.read')).toBe(false);
    } finally {
      await destroyCast({ p });
    }
  });

  it('an agent’s request can register, grant, revoke or ungrant nothing', async () => {
    const a = (await register(cast.sam, 'cannot act')).data!;
    const s = secret();
    for (const [sql, params] of [
      ['select public.agent_register($1, $2, $3, $4, $5)', ['x', 'mcp', s.prefix, s.hash, 30]],
      ['select public.agent_grant($1, $2, $3, $4)', [a, projectId, 'items.read', 'review']],
    ] as const) {
      await expect(asAgent(cast.sam, a, sql, [...params]), sql).rejects.toThrow(/not_allowed/);
    }
    expect((await grant(cast.sam, a, 'items.read')).error).toBeNull();
    // Read back inside the same transaction, before it rolls back, so a change the agent made would show.
    await db.query('begin');
    let after: { revoked: boolean; granted: number };
    try {
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: cast.sam.id, role: 'authenticated', cav_agent: a })]);
      await db.query('set local role authenticated');
      await db.query('select public.agent_revoke($1)', [a]);
      await db.query(`select public.agent_ungrant($1, $2, 'items.read')`, [a, projectId]);
      await db.query('reset role');
      after = (await db.query(
        `select (select revoked_at is not null from public.agents where id = $1) as revoked,
                (select count(*)::int from public.agent_grants where agent_id = $1) as granted`, [a])).rows[0];
    } finally {
      await db.query('rollback');
    }
    expect(after).toEqual({ revoked: false, granted: 1 });
  });

  it('the internal policy readers cannot be called by a signed-in person', async () => {
    await expect(asAgent(cast.riley, null, 'select internal.agent_policy($1)', [projectId])).rejects.toThrow(/permission denied/);
    await expect(asAgent(cast.riley, null, 'select internal.agent_default_policy()')).rejects.toThrow(/permission denied/);
  });

  it('the token lookup is the service role’s only', async () => {
    const r = await register(cast.sam, 'session');
    expect((await cast.sam.client.rpc('agent_session', { p_hash: r.hash })).error).not.toBeNull();
    const svc = await adminClient().rpc('agent_session', { p_hash: r.hash });
    expect(svc.error).toBeNull();
    expect(svc.data).toEqual([{ agent_id: r.data, owner_id: cast.sam.id }]);
  });

  it('every scope an endpoint names is a scope an agent can hold', async () => {
    const { ENDPOINT_SCOPES } = await import('@/lib/api/scopes');
    const rows = await db.query(`select scope from internal.api_scopes`);
    const known = new Set(rows.rows.map((r) => r.scope as string));
    const person = new Set(['me', 'projects.list', 'person']);
    for (const scope of new Set(Object.values(ENDPOINT_SCOPES) as string[])) {
      if (!person.has(scope)) expect(known.has(scope), scope).toBe(true);
    }
  });
});

describe('deleting an account', () => {
  it('an account whose agent wrote to the event log can still be deleted, and the log keeps the agent’s id', async () => {
    const p = await createPersona('agents-deleted');
    expect((await cast.sam.client.from('project_crew').insert({ project_id: projectId, user_id: p.id, craft: 'Writer', status: 'confirmed', role: 'contributor' } as never)).error).toBeNull();
    const a = (await register(p, 'writes')).data!;
    await db.query(
      `insert into public.project_events (project_id, actor_user, actor_agent, source, table_name, row_id, op, after_hash)
       values ($1, $2, $3, 'api', 'scenes', gen_random_uuid(), 'insert', '0123456789abcdef')`,
      [projectId, p.id, a],
    );
    expect((await adminClient().auth.admin.deleteUser(p.id)).error).toBeNull();
    const ev = await db.query(`select actor_user, actor_agent from public.project_events where actor_agent = $1`, [a]);
    expect(ev.rows).toEqual([{ actor_user: null, actor_agent: a }]);
    expect((await db.query(`select 1 from public.agents where id = $1`, [a])).rowCount).toBe(0);
  });
});
