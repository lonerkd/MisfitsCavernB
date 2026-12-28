import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import {
  createAgent, grantAgent, listAgents, projectAgents, revokeAgent, setProjectAgentPolicy, ungrantAgent,
} from '@/lib/api/handlers/agents';
import type { Principal } from '@/lib/api/principal';
import { createCast, createPersona, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// The person-only agent routes (BACKLOG 3.88 slice 10b; build pack 10-13, 1.5), each handler run with the persona's own
// client so RLS and the agent functions decide. Sam owns the project, Jordan is confirmed crew, Riley is an outsider.
let cast: Cast;
let pid: string;
let db: pg.Client;
const deps = { flagEnv: 'local' as const };
const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const q = (s = '') => new URLSearchParams(s);
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
const make = (p: Persona, name: string, kind = 'mcp') => createAgent(p.client, me(p), JSON.stringify({ name, kind }), deps);
const grant = (p: Persona, aid: string, scope: string, extra: Record<string, unknown> = {}, project = pid) =>
  grantAgent(p.client, me(p), aid, JSON.stringify({ project_id: project, scope, ...extra }), deps);

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId: pid } = await createCrewedProject(cast, 'Agent routes'));
});
afterAll(async () => {
  await db.query(`delete from internal.api_meter where principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
  await destroyCast(cast);
  await db.end();
});

describe('a person\'s agents', () => {
  it('create answers the token once; the list never carries it', async () => {
    const a = await make(cast.sam, 'Notes bot');
    expect(a.token).toMatch(/^cav_[a-z0-9]{8}_[A-Za-z0-9_-]{43}$/);
    expect(a.prefix).toBe(a.token.slice(0, 12));
    const list = await listAgents(cast.sam.client, me(cast.sam), q(), deps);
    expect(list.items.find((x) => x.id === a.id)).toMatchObject({ name: 'Notes bot', kind: 'mcp', prefix: a.prefix, state: 'live', grants: [] });
    expect(JSON.stringify(list)).not.toContain(a.token);
    expect(list.scopes).toHaveLength(16);
    expect((await listAgents(cast.jordan.client, me(cast.jordan), q(), deps)).items.find((x) => x.id === a.id)).toBeUndefined();
  });

  it('the eleventh live agent is 409 agent_limit', async () => {
    const p = await createPersona('agents-routes-ten');
    try {
      for (let i = 0; i < 10; i++) await make(p, `a${i}`);
      const e = await refused(make(p, 'one too many'));
      expect([e.status, e.details.reason]).toEqual([409, 'agent_limit']);
    } finally {
      await db.query(`delete from internal.api_meter where principal = $1`, [`u:${p.id}`]);
      await destroyCast({ p });
    }
  });

  it('a grant answers the agent\'s grants on the project, a write bringing its read', async () => {
    const a = await make(cast.sam, 'Writer');
    const out = await grant(cast.sam, a.id, 'items.write');
    expect(out.grants.map((g) => g.scope)).toEqual(['items.read', 'items.write']);
    expect(out.grants[0].label).toBe('Read things and links');
    const listed = (await listAgents(cast.sam.client, me(cast.sam), q(), deps)).items.find((x) => x.id === a.id)!;
    expect(listed.grants.map((g) => [g.project_title, g.scope])).toEqual([['Agent routes', 'items.read'], ['Agent routes', 'items.write']]);
  });

  it('a grant says why it is refused', async () => {
    const j = await make(cast.jordan, 'Jordan\'s');
    expect((await refused(grant(cast.jordan, j.id, 'items.read', { apply_mode: 'direct' }))).details.reason).toBe('direct_needs_owner');
    // A contributor shapes the project; as a viewer Jordan does not, so a shaper-only scope says why.
    const setRole = async (role: 'contributor' | 'viewer') => expect((await cast.sam.client.from('project_crew').update({ role })
      .eq('project_id', pid).eq('user_id', cast.jordan.id)).error).toBeNull();
    await setRole('viewer');
    try {
      expect((await refused(grant(cast.jordan, j.id, 'events.read'))).details.reason).toBe('needs_shaping');
    } finally {
      await setRole('contributor');
    }
    const r = await make(cast.riley, 'Riley\'s');
    expect((await refused(grant(cast.riley, r.id, 'items.read'))).status).toBe(404);
    expect((await refused(grant(cast.jordan, r.id, 'items.read'))).status).toBe(404);
  });

  it('ungrant takes one scope back; revoke is 204 twice and 404 for someone else\'s agent', async () => {
    const a = await make(cast.sam, 'Short lived');
    await grant(cast.sam, a.id, 'script.read');
    await ungrantAgent(cast.sam.client, me(cast.sam), a.id, q(`project=${pid}&scope=script.read`), deps);
    const listed = (await listAgents(cast.sam.client, me(cast.sam), q(), deps)).items.find((x) => x.id === a.id)!;
    expect(listed.grants).toEqual([]);
    expect((await refused(revokeAgent(cast.jordan.client, me(cast.jordan), a.id, deps))).status).toBe(404);
    await revokeAgent(cast.sam.client, me(cast.sam), a.id, deps);
    await revokeAgent(cast.sam.client, me(cast.sam), a.id, deps);
    expect((await listAgents(cast.sam.client, me(cast.sam), q(), deps)).items.find((x) => x.id === a.id)!.state).toBe('revoked');
  });
});

describe('a project\'s agents', () => {
  it('the creator sees every agent on the project and the default policy; anyone else gets 404', async () => {
    const j = await make(cast.jordan, 'Crew helper');
    await grant(cast.jordan, j.id, 'items.read');
    const out = await projectAgents(cast.sam.client, me(cast.sam), pid, q(), deps);
    expect(out).toMatchObject({ policy: 'members', is_default: true });
    expect(out.items.find((x) => x.agent_id === j.id)).toMatchObject({ name: 'Crew helper', owner_id: cast.jordan.id, live: true, scopes: [{ scope: 'items.read' }] });
    for (const p of [cast.jordan, cast.riley]) expect((await refused(projectAgents(p.client, me(p), pid, q(), deps))).status).toBe(404);
  });

  it('the creator sets the policy; off stops new grants; anyone else is 404; an unknown value is 400', async () => {
    expect(await setProjectAgentPolicy(cast.sam.client, me(cast.sam), pid, '{"policy":"off"}', deps)).toEqual({ policy: 'off' });
    expect(await projectAgents(cast.sam.client, me(cast.sam), pid, q(), deps)).toMatchObject({ policy: 'off', is_default: false });
    const j = await make(cast.jordan, 'Too late');
    expect((await refused(grant(cast.jordan, j.id, 'items.read'))).details.reason).toBe('agents_off');
    expect((await refused(setProjectAgentPolicy(cast.jordan.client, me(cast.jordan), pid, '{"policy":"members"}', deps))).status).toBe(404);
    expect((await refused(setProjectAgentPolicy(cast.sam.client, me(cast.sam), pid, '{"policy":"Off"}', deps))).status).toBe(400);
    await setProjectAgentPolicy(cast.sam.client, me(cast.sam), pid, '{"policy":"members"}', deps);
  });

  it('the creator may take back a crew member\'s agent\'s grant on their project', async () => {
    const j = await make(cast.jordan, 'Removable');
    await grant(cast.jordan, j.id, 'items.read');
    await ungrantAgent(cast.sam.client, me(cast.sam), j.id, q(`project=${pid}&scope=items.read`), deps);
    expect((await projectAgents(cast.sam.client, me(cast.sam), pid, q(), deps)).items.find((x) => x.agent_id === j.id)).toBeUndefined();
  });
});
