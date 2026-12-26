import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { agentGate } from '@/lib/api/caller';
import { ApiError } from '@/lib/api/errors';
import { getMe } from '@/lib/api/handlers/me';
import { take } from '@/lib/api/meter';
import { resolveAgent } from '@/lib/api/session';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Agent sessions with real tokens (BACKLOG 3.88 slice 10b). A token is made as the agent register route makes it, looked
// up through agent_session with the service role, and signed with the local stack's own development secret, so these
// requests reach PostgREST exactly as an agent's will: RLS, the per-table agent rules and the meter all see the agent.
let cast: Cast;
let projectId: string;
let otherProject: string;
let db: pg.Client;

// The local stack's default secret when the CLI does not print it.
const SECRET = process.env.SUPABASE_TEST_JWT_SECRET || 'super-secret-jwt-token-with-at-least-32-characters-long';
const env = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_TEST_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.SUPABASE_TEST_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_TEST_SERVICE_KEY,
};
const deps = { env, key: { alg: 'HS256' as const, secret: SECRET }, flagEnv: 'local' as const };

const ALPHA = 'abcdefghijklmnopqrstuvwxyz0123456789';
function newToken() {
  const prefix = `cav_${Array.from(randomBytes(8), (b) => ALPHA[b % 36]).join('')}`;
  const token = `${prefix}_${randomBytes(32).toString('base64url')}`;
  return { prefix, token, hash: createHash('sha256').update(token, 'utf8').digest('hex') };
}
async function register(p: Persona, name: string) {
  const t = newToken();
  const r = await p.client.rpc('agent_register', { p_name: name, p_kind: 'api', p_prefix: t.prefix, p_hash: t.hash, p_days: 30 });
  expect(r.error).toBeNull();
  return { id: r.data as string, token: t.token };
}
async function grant(p: Persona, agent: string, scope: string, pid = projectId) {
  const r = await p.client.rpc('agent_grant', { p_agent: agent, p_project: pid, p_scope: scope, p_apply_mode: 'review' });
  expect(r.error).toBeNull();
}
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Agent sessions'));
  ({ projectId: otherProject } = await createCrewedProject(cast, 'Agent sessions, the other one'));
  for (const pid of [projectId, otherProject]) {
    expect((await cast.sam.client.from('project_items').insert({ project_id: pid, kind: 'idea', label: 'a thing', fields: {} })).error).toBeNull();
  }
});
afterAll(async () => {
  await db.query(`delete from internal.api_meter where principal like 'a:%' or principal = any($1)`, [[cast.sam, cast.jordan].map((p) => `u:${p.id}`)]);
  await destroyCast(cast);
  await db.end();
});

describe('a real token', () => {
  it('resolves to its owner and agent, and me lists its grants', async () => {
    const a = await register(cast.sam, 'Reader');
    await grant(cast.sam, a.id, 'items.read');
    const { principal, client } = await resolveAgent(`Bearer ${a.token}`, deps);
    expect(principal).toEqual({ kind: 'agent', userId: cast.sam.id, agentId: a.id });
    const me = await getMe(client, principal, new URLSearchParams());
    expect(me).toMatchObject({ kind: 'agent', user_id: cast.sam.id, agent: { id: a.id, name: 'Reader', kind: 'api' },
      grants: [{ project_id: projectId, scope: 'items.read', apply_mode: 'review' }] });
  });

  it('reads only what its grants allow, never more than its owner', async () => {
    const a = await register(cast.sam, 'Items');
    await grant(cast.sam, a.id, 'items.read');
    const { client } = await resolveAgent(`Bearer ${a.token}`, deps);
    expect((await client.from('project_items').select('id').eq('project_id', projectId)).data).toHaveLength(1);
    expect((await client.from('project_items').select('id').eq('project_id', otherProject)).data).toEqual([]);
    expect((await client.from('notifications').select('id')).data).toEqual([]);
  });

  it('the early check: no grant on the project is 404, a missing scope is 403, a person-only route is 403', async () => {
    const a = await register(cast.sam, 'Gate');
    await grant(cast.sam, a.id, 'items.read');
    const { principal, client } = await resolveAgent(`Bearer ${a.token}`, deps);
    await expect(agentGate(client, principal, 'items.list', projectId)).resolves.toBeUndefined();
    expect((await refused(agentGate(client, principal, 'items.list', otherProject))).status).toBe(404);
    const e = await refused(agentGate(client, principal, 'budget.summary', projectId));
    expect([e.status, e.details]).toEqual([403, { reason: 'missing_scope', scope: 'budget.read' }]);
    expect((await refused(agentGate(client, principal, 'intake.promote', projectId))).details.reason).toBe('people_only');
  });

  it('a write it may make is logged with the agent', async () => {
    const a = await register(cast.sam, 'Writer');
    await grant(cast.sam, a.id, 'items.write');
    await grant(cast.sam, a.id, 'items.read');
    const { client } = await resolveAgent(`Bearer ${a.token}`, deps);
    const ins = await client.from('project_items').insert({ project_id: projectId, kind: 'idea', label: 'from the agent', fields: {} }).select('id').single();
    expect(ins.error).toBeNull();
    const ev = await db.query(`select actor_user, actor_agent from public.project_events where row_id = $1 and op = 'insert'`, [ins.data!.id]);
    expect(ev.rows).toEqual([{ actor_user: cast.sam.id, actor_agent: a.id }]);
  });

  it('the meter keeps the agent its own row', async () => {
    const a = await register(cast.sam, 'Metered');
    await grant(cast.sam, a.id, 'intake.read');
    const { client } = await resolveAgent(`Bearer ${a.token}`, deps);
    await take(client, projectId, 'intake.list');
    expect((await db.query(`select count(*)::int n from internal.api_meter where principal = $1`, [`a:${a.id}`])).rows[0].n).toBeGreaterThan(0);
  });

  it('a revoked token is refused on its next call', async () => {
    const a = await register(cast.sam, 'Revoked');
    await resolveAgent(`Bearer ${a.token}`, deps);
    expect((await cast.sam.client.rpc('agent_revoke', { p_agent: a.id })).error).toBeNull();
    expect((await refused(resolveAgent(`Bearer ${a.token}`, deps))).details.reason).toBe('invalid_token');
  });

  it('a token nobody made is refused', async () => {
    expect((await refused(resolveAgent(`Bearer ${newToken().token}`, deps))).details.reason).toBe('invalid_token');
  });

  it('a token signed with the wrong secret is refused by the database', async () => {
    const a = await register(cast.sam, 'Wrong key');
    await grant(cast.sam, a.id, 'items.read');
    const { client } = await resolveAgent(`Bearer ${a.token}`, { ...deps, key: { alg: 'HS256', secret: 'y'.repeat(40) } });
    const r = await client.from('project_items').select('id').eq('project_id', projectId);
    expect(r.error?.code).toMatch(/^PGRST30/);
    const { principal } = await resolveAgent(`Bearer ${a.token}`, deps);
    const e = await refused(agentGate(client, principal, 'me', null));
    expect([e.status, e.details.reason]).toEqual([503, 'signing_rejected']);
  });
});
