import { describe, expect, it, vi } from 'vitest';
import { agentGate } from '../caller';
import { ApiError } from '../errors';
import { PERSON_ONLY } from '../scopes';
import { hashToken, parseBearer } from '../session';
import {
  agentsDbError, agentsOnFor, agentState, createAgent, grantAgent, listAgents, newAgentToken, projectAgents, revokeAgent,
  setProjectAgentPolicy, ungrantAgent,
} from './agents';

type Client = Parameters<typeof listAgents>[0];
const person = { kind: 'person' as const, userId: 'aaaaaaaa-0000-4000-8000-000000000001' };
const agent = { kind: 'agent' as const, userId: person.userId, agentId: 'agent' };
const AID = 'bbbbbbbb-0000-4000-8000-000000000002';
const PID = 'cccccccc-0000-4000-8000-000000000003';
const NAMES = ['agents.list', 'agents.create', 'agents.revoke', 'agents.grant', 'agents.ungrant', 'project.agents', 'project.agents.policy'];

async function refused(p: Promise<unknown> | (() => unknown)): Promise<ApiError> {
  try { await (typeof p === 'function' ? p() : p); } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}

/** A client whose every table read answers `rows[table]` and whose rpc answers `rpcs[name]` (api_take always allows). */
function fakeClient(rows: Record<string, unknown> = {}, rpcs: Record<string, { data?: unknown; error?: unknown }> = {}) {
  const rpc = vi.fn(async (name: string, _args?: unknown) => name === 'api_take'
    ? { data: { allowed: true, reason: null, retry_after: null }, error: null }
    : { data: rpcs[name]?.data ?? null, error: rpcs[name]?.error ?? null });
  const from = vi.fn((table: string) => {
    const answer = { data: rows[table] ?? null, error: null };
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'limit']) chain[m] = () => chain;
    chain.maybeSingle = async () => ({ data: Array.isArray(answer.data) ? answer.data[0] ?? null : answer.data, error: null });
    chain.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(answer).then(ok, bad);
    return chain;
  });
  return { client: { rpc, from } as unknown as Client, rpc, from };
}

describe('a new token', () => {
  it('is cav_ and eight characters of [a-z0-9], then 43 base64url characters', () => {
    for (let i = 0; i < 200; i++) {
      const t = newAgentToken();
      expect(t.prefix).toMatch(/^cav_[a-z0-9]{8}$/);
      expect(t.token).toMatch(/^cav_[a-z0-9]{8}_[A-Za-z0-9_-]{43}$/);
      expect(t.token.startsWith(`${t.prefix}_`)).toBe(true);
    }
  });

  it('parses as a bearer token and hashes as the session lookup hashes it', () => {
    const t = newAgentToken();
    expect(parseBearer(`Bearer ${t.token}`)).toEqual({ token: t.token, prefix: t.prefix });
    expect(t.hash).toBe(hashToken(t.token));
    expect(t.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('drops bytes at or above 252, so every character of the prefix is equally likely', () => {
    // 252 → dropped, 0 → a, 35 → 9, 36 → a, 251 → 251 % 36 = 35 → 9.
    const bytes = [252, 255, 0, 35, 36, 251, 1, 2, 3, 4];
    const rand = (n: number) => n === 32 ? Buffer.alloc(32, 7) : Buffer.from([...bytes, ...Array(n).fill(0)].slice(0, n));
    expect(newAgentToken(rand).prefix).toBe('cav_a9a9bcde');
  });

  it('every letter and digit turns up', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) for (const c of newAgentToken().prefix.slice(4)) seen.add(c);
    expect(seen.size).toBe(36);
  });
});

describe('refusals from the agent functions', () => {
  it('maps each error the functions raise', () => {
    const e = (message: string, code: string, scope?: string) => {
      const x = agentsDbError({ message, code }, scope);
      return [x.status, x.details.reason];
    };
    expect(e('agent_limit', 'P0001')).toEqual([409, 'agent_limit']);
    expect(e('not_found', 'P0002')).toEqual([404, undefined]);
    expect(e('agents_off', '42501')).toEqual([403, 'agents_off']);
    expect(e('direct_needs_owner', '42501')).toEqual([403, 'direct_needs_owner']);
    expect(e('unknown_scope', '22023')).toEqual([400, 'unknown_scope']);
    expect(e('bad_apply_mode', '22023')).toEqual([400, 'bad_apply_mode']);
    expect(e('not_allowed', '42501', 'events.read')).toEqual([403, 'needs_shaping']);
    expect(e('not_allowed', '42501', 'budget.read')).toEqual([403, 'missing_capability']);
    expect(agentsDbError({ message: 'not_allowed', code: '42501' }, 'budget.write').details).toMatchObject({ capability: 'budget.write' });
    expect(e('not_allowed', '42501', 'items.read')).toEqual([403, 'not_allowed']);
    expect(e('Only the project owner can change this', '42501')).toEqual([404, undefined]);
    expect(e('anything', 'XX000')).toEqual([500, undefined]);
  });
});

describe('who may call', () => {
  it('every agent route is person-only, and an agent is refused before any database call', async () => {
    for (const n of NAMES) {
      expect(PERSON_ONLY.has(n as never), n).toBe(true);
      const rpc = vi.fn();
      const e = await refused(agentGate({ rpc } as never, agent, n, PID));
      expect([e.status, e.details.reason]).toEqual([403, 'people_only']);
      expect(rpc).not.toHaveBeenCalled();
    }
  });

  it('the handlers refuse an agent themselves too', async () => {
    const { client, rpc } = fakeClient();
    const calls = [
      () => listAgents(client, agent, new URLSearchParams()),
      () => createAgent(client, agent, '{"name":"x","kind":"mcp"}'),
      () => revokeAgent(client, agent, AID),
      () => grantAgent(client, agent, AID, `{"project_id":"${PID}","scope":"items.read"}`),
      () => ungrantAgent(client, agent, AID, new URLSearchParams(`project=${PID}&scope=items.read`)),
      () => projectAgents(client, agent, PID, new URLSearchParams()),
      () => setProjectAgentPolicy(client, agent, PID, '{"policy":"off"}'),
    ];
    for (const c of calls) expect((await refused(c)).details.reason).toBe('people_only');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('the flag: off where it is off (404), on locally, admins only in an admins production', async () => {
    const { client } = fakeClient({ profiles: [{ is_admin: false }] });
    expect(await agentsOnFor(client, person.userId, 'local')).toBe(true);
    expect(await agentsOnFor(client, person.userId, 'preview')).toBe(false);
    expect(await agentsOnFor(client, person.userId, 'production')).toBe(false);
    const e = await refused(listAgents(client, person, new URLSearchParams(), { flagEnv: 'preview' }));
    expect(e.status).toBe(404);
  });
});

describe('the handlers, with a stand-in database', () => {
  it('create sends only the hash and answers the token once', async () => {
    const { client, rpc } = fakeClient({ agents: [{ id: AID, token_prefix: 'cav_abcdefgh', expires_at: '2027-01-27T00:00:00Z' }] }, { agent_register: { data: AID } });
    const out = await createAgent(client, person, '{"name":" Notes bot ","kind":"api"}', { flagEnv: 'local' });
    const args = rpc.mock.calls.find((c) => c[0] === 'agent_register')![1] as unknown as Record<string, unknown>;
    expect(args).toMatchObject({ p_name: 'Notes bot', p_kind: 'api', p_days: 30 });
    expect(String(args.p_hash)).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(args)).not.toContain(out.token);
    expect(args.p_prefix).toBe(out.token.slice(0, 12));
    expect(args.p_hash).toBe(hashToken(out.token));
    expect(out).toMatchObject({ id: AID, expires_at: '2027-01-27T00:00:00Z' });
  });

  it('the eleventh agent is 409 agent_limit, and no error body carries a token', async () => {
    const { client } = fakeClient({}, { agent_register: { error: { code: 'P0001', message: 'agent_limit' } } });
    const e = await refused(createAgent(client, person, '{"name":"x","kind":"mcp"}', { flagEnv: 'local' }));
    expect([e.status, e.details.reason]).toEqual([409, 'agent_limit']);
    expect(JSON.stringify(e.body())).not.toMatch(/cav_|eyJ/);
  });

  it('revoke is 404 for an agent that is not the person\'s', async () => {
    const { client, rpc } = fakeClient({ agents: [] });
    expect((await refused(revokeAgent(client, person, AID, { flagEnv: 'local' }))).status).toBe(404);
    expect(rpc.mock.calls.some((c) => c[0] === 'agent_revoke')).toBe(false);
  });

  it('a refused grant says why, from the scope\'s own row', async () => {
    const { client } = fakeClient({}, { agent_grant: { error: { code: '42501', message: 'not_allowed' } } });
    const e = await refused(grantAgent(client, person, AID, `{"project_id":"${PID}","scope":"budget.read"}`, { flagEnv: 'local' }));
    expect(e.details).toEqual({ reason: 'missing_capability', scope: 'budget.read', capability: 'budget.read' });
    const u = await refused(grantAgent(client, person, AID, `{"project_id":"${PID}","scope":"nope.read"}`, { flagEnv: 'local' }));
    expect([u.status, u.details.reason]).toEqual([400, 'unknown_scope']);
  });

  it('the project routes are the creator\'s alone', async () => {
    const { client, rpc } = fakeClient({ projects: [{ id: PID, creator_id: 'someone-else', settings: {} }] });
    expect((await refused(projectAgents(client, person, PID, new URLSearchParams(), { flagEnv: 'local' }))).status).toBe(404);
    expect(rpc.mock.calls.some((c) => c[0] === 'project_agents')).toBe(false);
  });

  it('the creator sees the policy, whether it is the default, and each agent with its labels', async () => {
    const { client } = fakeClient({ projects: [{ id: PID, creator_id: person.userId, settings: { agents: 'owner' } }] }, {
      project_agents: { data: [{ agent_id: AID, agent_name: 'Notes bot', owner_id: person.userId, owner_username: 'sam', scopes: ['items.read'], apply_modes: ['review'], last_used_at: null, live: true }] },
    });
    expect(await projectAgents(client, person, PID, new URLSearchParams(), { flagEnv: 'local' })).toEqual({
      policy: 'owner', is_default: false,
      items: [{ agent_id: AID, name: 'Notes bot', owner_id: person.userId, owner_username: 'sam', scopes: [{ scope: 'items.read', label: 'Read things and links' }], apply_modes: ['review'], last_used_at: null, live: true }],
    });
  });

  it('the policy writes one key through patch_project_settings, and a non-creator is 404', async () => {
    const ok = fakeClient({}, { patch_project_settings: { data: { agents: 'off' } } });
    expect(await setProjectAgentPolicy(ok.client, person, PID, '{"policy":"off"}', { flagEnv: 'local' })).toEqual({ policy: 'off' });
    expect(ok.rpc.mock.calls.find((c) => c[0] === 'patch_project_settings')![1]).toEqual({ p_project_id: PID, p_patch: { agents: 'off' } });
    const no = fakeClient({}, { patch_project_settings: { error: { code: '42501', message: 'Only the project owner can change this' } } });
    expect((await refused(setProjectAgentPolicy(no.client, person, PID, '{"policy":"off"}', { flagEnv: 'local' }))).status).toBe(404);
  });

  it('list reads each agent\'s state and its grants with labels and titles', async () => {
    const now = new Date('2027-01-01T00:00:00Z');
    const { client } = fakeClient({
      agents: [
        { id: AID, name: 'A', kind: 'mcp', token_prefix: 'cav_aaaaaaaa', created_at: '2026-12-28T00:00:00Z', expires_at: '2027-01-27T00:00:00Z', last_used_at: null, revoked_at: null },
      ],
      agent_grants: [{ agent_id: AID, project_id: PID, scope: 'items.read', apply_mode: 'review' }],
      projects: [{ id: PID, title: 'Film' }],
    });
    const out = await listAgents(client, person, new URLSearchParams(), { flagEnv: 'local', now: () => now });
    expect(out.items).toEqual([{ id: AID, name: 'A', kind: 'mcp', prefix: 'cav_aaaaaaaa', created_at: '2026-12-28T00:00:00Z', expires_at: '2027-01-27T00:00:00Z', last_used_at: null, state: 'live',
      grants: [{ project_id: PID, project_title: 'Film', scope: 'items.read', label: 'Read things and links', apply_mode: 'review' }] }]);
    expect(out.scopes).toHaveLength(16);
    expect(out.scopes.find((s) => s.scope === 'events.read')).toMatchObject({ shaper_only: true, capability: null });
  });

  it('state: revoked wins, then expired', () => {
    const now = new Date('2027-01-01T00:00:00Z');
    expect(agentState({ expires_at: '2027-02-01T00:00:00Z', revoked_at: '2026-12-30T00:00:00Z' }, now)).toBe('revoked');
    expect(agentState({ expires_at: '2027-01-01T00:00:00Z', revoked_at: null }, now)).toBe('expired');
    expect(agentState({ expires_at: '2027-01-02T00:00:00Z', revoked_at: null }, now)).toBe('live');
  });
});
