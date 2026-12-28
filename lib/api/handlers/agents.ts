// Managing agents (BACKLOG 3.88 slice 10b; build pack 10-13, 1.5): a person lists, makes and revokes their own agents,
// grants and takes back scopes on projects, and a project's creator sees every agent on their project and chooses who may
// bring one. People only: an agent's bearer token is refused before any of this runs (PERSON_ONLY in ../scopes.ts), and
// every database function here refuses an agent's request too. Everything runs under the person's own session; the
// writes go only through the definer functions of 20261227000500_agents, and the policy through patch_project_settings.
//
// A new agent's token is made here and shown once: only its SHA-256 reaches the database (agent_register), the token is
// in the 201 body alone (no-store), and it is never in a log line or an error body.
import { randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { flagEnv, flagOn, type FlagEnv } from '@/lib/flags';
import { isAgentScope, policyOf, SCOPE_INFO, scopeLabel, scopeList, type AgentPolicy } from '../agent-scopes';
import { ApiError, fromPostgres } from '../errors';
import { take } from '../meter';
import type { Principal } from '../principal';
import {
  AGENT_UNGRANT_REASONS, AgentUngrantQuery, NoQuery, parseAgentCreate, parseAgentGrant, parseAgentPolicy, parseId, parseQuery,
} from '../schemas';
import { requireScope } from '../scopes';
import { hashToken } from '../session';

type Client = SupabaseClient<Database>;

export interface AgentsDeps { flagEnv?: FlagEnv; now?: () => Date }

/** The most live agents a person may hold (agent_register's own ceiling). */
export const AGENT_LIMIT = 10;

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** The largest byte below 256 that is a multiple of 36: bytes at or above it are dropped, so every character is equally likely. */
const UNBIASED = 252;

/**
 * A new token, `cav_` and eight characters uniform over [a-z0-9] (rejection sampling), then `_` and 32 random bytes as
 * base64url (43 characters): exactly the shape lib/api/session.ts parses, with the hash it looks up.
 */
export function newAgentToken(rand: (n: number) => Buffer = randomBytes): { prefix: string; token: string; hash: string } {
  let tail = '';
  while (tail.length < 8) {
    for (const b of rand(16)) {
      if (b >= UNBIASED) continue;
      tail += ALPHABET[b % 36];
      if (tail.length === 8) break;
    }
  }
  const prefix = `cav_${tail}`;
  const token = `${prefix}_${rand(32).toString('base64url')}`;
  return { prefix, token, hash: hashToken(token) };
}

/**
 * A refusal from the agent functions, in the API's words (build pack 10-13, 1.5). agent_grant says only `not_allowed`
 * when the person may not grant a scope; the scope's own row says why (shapers only, or a capability).
 */
export function agentsDbError(err: { code?: string | null; message?: string | null } | null | undefined, scope?: string): ApiError {
  const code = err?.code ?? '';
  const message = (err?.message ?? '').trim();
  if (message === 'agent_limit') return new ApiError('conflict', { reason: 'agent_limit', max: AGENT_LIMIT });
  if (message === 'not_found' || code === 'P0002') return new ApiError('not_found');
  if (message === 'agents_off') return new ApiError('forbidden', { reason: 'agents_off' });
  if (message === 'direct_needs_owner') return new ApiError('forbidden', { reason: 'direct_needs_owner' });
  if (message === 'unknown_scope') return new ApiError('invalid', { reason: 'unknown_scope', path: 'scope' });
  if (message === 'bad_apply_mode') return new ApiError('invalid', { reason: 'bad_apply_mode', path: 'apply_mode' });
  if (message === 'not_allowed' && code === '42501') {
    const info = scope && isAgentScope(scope) ? SCOPE_INFO[scope] : null;
    if (info?.shaper_only) return new ApiError('forbidden', { reason: 'needs_shaping', scope });
    if (info?.capability) return new ApiError('forbidden', { reason: 'missing_capability', scope, capability: info.capability });
    return new ApiError('forbidden', { reason: 'not_allowed' });
  }
  return fromPostgres(err);
}

/**
 * Whether the `agents` flag is on for this person: on where it is on for everyone; in production's `admins` mode only
 * for an admin (their own profile row). The /api/v1/agents routes are also gated by the proxy; the project routes share
 * the projects prefix, so this is their only gate.
 */
export async function agentsOnFor(client: Client, userId: string, env: FlagEnv = flagEnv()): Promise<boolean> {
  if (flagOn('agents', { env })) return true;
  if (!flagOn('agents', { env, isAdmin: true })) return false;
  const r = await client.from('profiles').select('is_admin').eq('id', userId).maybeSingle();
  if (r.error) throw fromPostgres(r.error);
  return r.data?.is_admin === true;
}
async function requireAgentsOn(client: Client, principal: Principal, deps: AgentsDeps): Promise<void> {
  if (!(await agentsOnFor(client, principal.userId, deps.flagEnv))) throw new ApiError('not_found');
}

export type AgentState = 'live' | 'expired' | 'revoked';
export function agentState(a: { expires_at: string; revoked_at: string | null }, now: Date): AgentState {
  if (a.revoked_at) return 'revoked';
  return new Date(a.expires_at).getTime() <= now.getTime() ? 'expired' : 'live';
}

const AGENT_COLS = 'id, name, kind, token_prefix, created_at, expires_at, last_used_at, revoked_at';

/** GET /api/v1/agents: the person's agents (live, expired and revoked), each with its grants, and every scope's label. */
export async function listAgents(client: Client, principal: Principal, params: URLSearchParams, deps: AgentsDeps = {}) {
  requireScope(principal, 'agents.list');
  parseQuery(NoQuery, params);
  await requireAgentsOn(client, principal, deps);
  await take(client, null, 'agents.list');
  const now = (deps.now ?? (() => new Date()))();

  const a = await client.from('agents').select(AGENT_COLS).eq('owner_id', principal.userId)
    .order('created_at', { ascending: false }).limit(200);
  if (a.error) throw fromPostgres(a.error);
  const agents = a.data ?? [];
  const ids = agents.map((x) => x.id);

  type Grant = { agent_id: string; project_id: string; scope: string; apply_mode: string };
  let grants: Grant[] = [];
  if (ids.length) {
    // The read policy also shows the creator other people's agents on their projects: ask only for this person's own.
    const g = await client.from('agent_grants').select('agent_id, project_id, scope, apply_mode').in('agent_id', ids);
    if (g.error) throw fromPostgres(g.error);
    grants = g.data ?? [];
  }
  const titles = new Map<string, string>();
  const pids = [...new Set(grants.map((g) => g.project_id))];
  if (pids.length) {
    // A project the person can no longer open reads with no title; the grant itself stays listed so it can be removed.
    const p = await client.from('projects').select('id, title').in('id', pids);
    if (p.error) throw fromPostgres(p.error);
    for (const row of p.data ?? []) titles.set(row.id, row.title);
  }

  const byAgent = new Map<string, Grant[]>();
  for (const g of grants) byAgent.set(g.agent_id, [...(byAgent.get(g.agent_id) ?? []), g]);
  return {
    items: agents.map((x) => ({
      id: x.id, name: x.name, kind: x.kind, prefix: x.token_prefix, created_at: x.created_at, expires_at: x.expires_at,
      last_used_at: x.last_used_at, state: agentState(x, now),
      grants: (byAgent.get(x.id) ?? [])
        .map((g) => ({ project_id: g.project_id, project_title: titles.get(g.project_id) ?? null, scope: g.scope, label: scopeLabel(g.scope), apply_mode: g.apply_mode }))
        .sort((p, q) => (p.project_title ?? '').localeCompare(q.project_title ?? '') || p.project_id.localeCompare(q.project_id) || p.scope.localeCompare(q.scope)),
    })),
    scopes: scopeList().map(({ scope, label, capability, shaper_only }) => ({ scope, label, capability, shaper_only })),
  };
}

/** POST /api/v1/agents: make an agent and answer its token, once. */
export async function createAgent(client: Client, principal: Principal, bodyText: string, deps: AgentsDeps = {}) {
  requireScope(principal, 'agents.create');
  const body = parseAgentCreate(bodyText);
  await requireAgentsOn(client, principal, deps);
  await take(client, null, 'agents.create');
  const t = newAgentToken();
  const r = await client.rpc('agent_register', { p_name: body.name, p_kind: body.kind, p_prefix: t.prefix, p_hash: t.hash, p_days: body.days });
  if (r.error) throw agentsDbError(r.error);
  const id = r.data as string;
  const row = await client.from('agents').select('id, token_prefix, expires_at').eq('id', id).maybeSingle();
  if (row.error || !row.data) throw new ApiError('internal');
  return { id: row.data.id, prefix: row.data.token_prefix, expires_at: row.data.expires_at, token: t.token };
}

/** The person's own agent, or 404: whether it is someone else's, gone or never was. */
async function ownAgent(client: Client, principal: Principal, aid: string): Promise<void> {
  const r = await client.from('agents').select('id').eq('id', aid).eq('owner_id', principal.userId).maybeSingle();
  if (r.error) throw fromPostgres(r.error);
  if (!r.data) throw new ApiError('not_found');
}

/** POST /api/v1/agents/{aid}/revoke: its token stops working at once. Revoking a revoked agent is the same 204. */
export async function revokeAgent(client: Client, principal: Principal, rawAid: string, deps: AgentsDeps = {}): Promise<void> {
  requireScope(principal, 'agents.revoke');
  const aid = parseId(rawAid);
  await requireAgentsOn(client, principal, deps);
  await take(client, null, 'agents.revoke');
  await ownAgent(client, principal, aid);
  const r = await client.rpc('agent_revoke', { p_agent: aid });
  if (r.error) throw agentsDbError(r.error);
}

/** PUT /api/v1/agents/{aid}/grants: give the agent one scope on one project; answers its grants on that project. */
export async function grantAgent(client: Client, principal: Principal, rawAid: string, bodyText: string, deps: AgentsDeps = {}) {
  requireScope(principal, 'agents.grant');
  const aid = parseId(rawAid);
  const body = parseAgentGrant(bodyText);
  if (!isAgentScope(body.scope)) throw new ApiError('invalid', { reason: 'unknown_scope', path: 'scope' });
  await requireAgentsOn(client, principal, deps);
  await take(client, body.project_id, 'agents.grant');
  // With no apply_mode, an existing grant keeps its own (a re-grant must not quietly turn 'direct' back to 'review').
  let mode = body.apply_mode;
  if (!mode) {
    const cur = await client.from('agent_grants').select('apply_mode')
      .eq('agent_id', aid).eq('project_id', body.project_id).eq('scope', body.scope).maybeSingle();
    if (cur.error) throw fromPostgres(cur.error);
    mode = cur.data?.apply_mode === 'direct' ? 'direct' : 'review';
  }
  const r = await client.rpc('agent_grant', { p_agent: aid, p_project: body.project_id, p_scope: body.scope, p_apply_mode: mode });
  if (r.error) throw agentsDbError(r.error, body.scope);
  const g = await client.from('agent_grants').select('scope, apply_mode').eq('agent_id', aid).eq('project_id', body.project_id).order('scope');
  if (g.error) throw fromPostgres(g.error);
  return {
    agent_id: aid, project_id: body.project_id,
    grants: (g.data ?? []).map((x) => ({ scope: x.scope, label: scopeLabel(x.scope), apply_mode: x.apply_mode })),
  };
}

/**
 * DELETE /api/v1/agents/{aid}/grants?project=&scope=: take one scope back. Its owner may, and so may the project's
 * creator for any agent on their project; anyone else changes nothing, and every case answers 204 (nothing leaks).
 */
export async function ungrantAgent(client: Client, principal: Principal, rawAid: string, params: URLSearchParams, deps: AgentsDeps = {}): Promise<void> {
  requireScope(principal, 'agents.ungrant');
  const aid = parseId(rawAid);
  const q = parseQuery(AgentUngrantQuery, params, AGENT_UNGRANT_REASONS);
  if (!isAgentScope(q.scope)) throw new ApiError('invalid', { reason: 'unknown_scope', path: 'scope' });
  await requireAgentsOn(client, principal, deps);
  const pid = q.project.toLowerCase();
  await take(client, pid, 'agents.ungrant');
  const r = await client.rpc('agent_ungrant', { p_agent: aid, p_project: pid, p_scope: q.scope });
  if (r.error) throw agentsDbError(r.error);
}

/** The project, for its creator only; anyone else gets 404, as if it were not there. */
async function createdProject(client: Client, principal: Principal, pid: string): Promise<{ settings: unknown }> {
  const r = await client.from('projects').select('id, creator_id, settings').eq('id', pid).maybeSingle();
  if (r.error) throw fromPostgres(r.error);
  if (!r.data || r.data.creator_id !== principal.userId) throw new ApiError('not_found');
  return { settings: r.data.settings };
}

/** GET /api/v1/projects/{pid}/agents: for the creator, who may bring agents here and every agent granted onto it. */
export async function projectAgents(client: Client, principal: Principal, rawPid: string, params: URLSearchParams, deps: AgentsDeps = {}) {
  requireScope(principal, 'project.agents');
  const pid = parseId(rawPid);
  parseQuery(NoQuery, params);
  await requireAgentsOn(client, principal, deps);
  await take(client, pid, 'project.agents');
  const { settings } = await createdProject(client, principal, pid);
  const r = await client.rpc('project_agents', { p_project: pid });
  if (r.error) throw fromPostgres(r.error);
  return {
    ...policyOf(settings),
    items: (r.data ?? []).map((x) => ({
      agent_id: x.agent_id, name: x.agent_name, owner_id: x.owner_id, owner_username: x.owner_username ?? null,
      scopes: (x.scopes ?? []).map((s) => ({ scope: s, label: scopeLabel(s) })),
      apply_modes: x.apply_modes ?? [], last_used_at: x.last_used_at ?? null, live: x.live,
    })),
  };
}

/** PUT /api/v1/projects/{pid}/agents/policy: the creator chooses members' agents, only theirs, or none. Off is immediate. */
export async function setProjectAgentPolicy(client: Client, principal: Principal, rawPid: string, bodyText: string, deps: AgentsDeps = {}): Promise<{ policy: AgentPolicy }> {
  requireScope(principal, 'project.agents.policy');
  const pid = parseId(rawPid);
  const body = parseAgentPolicy(bodyText);
  await requireAgentsOn(client, principal, deps);
  await take(client, pid, 'project.agents.policy');
  // patch_project_settings checks the creator itself; anyone else's 42501 reads as 404.
  const r = await client.rpc('patch_project_settings', { p_project_id: pid, p_patch: { agents: body.policy } });
  if (r.error) throw fromPostgres(r.error);
  return { policy: body.policy };
}
