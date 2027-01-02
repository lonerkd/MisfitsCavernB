'use client';

// The two agent screens' calls (BACKLOG 3.88 slice 10; build pack 10-13, 1.6): Settings › Agents and Project › Agents
// talk to the person-only routes of lib/api/handlers/agents.ts with the person's own session cookie. Every refusal is
// turned into plain words here, so a screen says the same thing whether it read the reason itself or the server did.
// A token passes through createAgent's answer and nowhere else: never into an error, a toast or a log.

import { supabase } from '@/lib/supabase/client';

export type AgentKind = 'mcp' | 'api';
export type AgentState = 'live' | 'expired' | 'revoked';
export type ApplyMode = 'review' | 'direct';
export type AgentPolicy = 'members' | 'owner' | 'off';

export interface AgentGrant { project_id: string; project_title: string | null; scope: string; label: string; apply_mode: ApplyMode }
export interface Agent {
  id: string; name: string; kind: AgentKind; prefix: string; created_at: string; expires_at: string;
  last_used_at: string | null; state: AgentState; grants: AgentGrant[];
}
export interface ScopeRow { scope: string; label: string; capability: string | null; shaper_only: boolean }
export interface AgentsList { items: Agent[]; scopes: ScopeRow[] }
export interface IssuedAgent { id: string; prefix: string; expires_at: string; token: string }
export interface MyProject { id: string; title: string; role: string }
export interface ProjectAgent {
  agent_id: string; name: string; owner_id: string; owner_username: string | null;
  scopes: { scope: string; label: string }[]; apply_modes: string[]; last_used_at: string | null; live: boolean;
}
export interface ProjectAgents { policy: AgentPolicy; is_default: boolean; items: ProjectAgent[] }

/** A refusal from the API: its code and reason, never its body. */
export class AgentsApiError extends Error {
  constructor(readonly status: number, readonly code: string, readonly details: Record<string, unknown>, message: string) {
    super(message);
  }
}

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init, credentials: 'same-origin', cache: 'no-store',
      headers: init.body ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
    });
  } catch {
    throw new AgentsApiError(0, 'offline', {}, 'No connection. Try again when you are back online.');
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null) as { error?: { code?: string; message?: string; details?: Record<string, unknown> } } | null;
  if (!res.ok) {
    const e = body?.error;
    throw new AgentsApiError(res.status, e?.code ?? 'internal', e?.details ?? {}, e?.message ?? 'Something went wrong on our side.');
  }
  return body as T;
}

export const listAgents = () => call<AgentsList>('/api/v1/agents');
export const createAgent = (input: { name: string; kind: AgentKind; days: number }) =>
  call<IssuedAgent>('/api/v1/agents', { method: 'POST', body: JSON.stringify(input) });
export const revokeAgent = (id: string) => call<void>(`/api/v1/agents/${encodeURIComponent(id)}/revoke`, { method: 'POST' });
export const grantScope = (id: string, input: { project_id: string; scope: string; apply_mode?: ApplyMode }) =>
  call<{ grants: { scope: string; apply_mode: ApplyMode }[] }>(`/api/v1/agents/${encodeURIComponent(id)}/grants`, { method: 'PUT', body: JSON.stringify(input) });
export const ungrantScope = (id: string, projectId: string, scope: string) =>
  call<void>(`/api/v1/agents/${encodeURIComponent(id)}/grants?project=${encodeURIComponent(projectId)}&scope=${encodeURIComponent(scope)}`, { method: 'DELETE' });
export const projectAgents = (pid: string) => call<ProjectAgents>(`/api/v1/projects/${encodeURIComponent(pid)}/agents`);
export const setProjectPolicy = (pid: string, policy: AgentPolicy) =>
  call<{ policy: AgentPolicy }>(`/api/v1/projects/${encodeURIComponent(pid)}/agents/policy`, { method: 'PUT', body: JSON.stringify({ policy }) });

/** The person's projects (the first two hundred), with whether they made each one. */
export async function myProjects(): Promise<MyProject[]> {
  const r = await call<{ items: MyProject[] }>('/api/v1/projects?limit=200');
  return r.items.map((p) => ({ id: p.id, title: p.title, role: p.role }));
}

/** What the person's own data can say about granting on a project: their capabilities and whether they shape it. */
export async function grantContext(pid: string): Promise<{ caps: ReadonlySet<string>; shapes: boolean }> {
  const [caps, summary] = await Promise.all([
    supabase.rpc('my_capabilities', { pid }),
    call<{ events?: { can_read?: boolean } }>(`/api/v1/projects/${encodeURIComponent(pid)}`),
  ]);
  if (caps.error) throw new AgentsApiError(0, 'internal', {}, 'Could not read what you can do on this project.');
  return { caps: new Set(caps.data ?? []), shapes: summary.events?.can_read === true };
}

const AREA: Record<string, string> = { script: 'Script', breakdown: 'Breakdown', schedule: 'Schedule', media: 'Media', budget: 'Budget' };
/** The permission's area as the role screens name it: `budget.read` is the Budget permission. */
export function capabilityArea(cap: string): string {
  const head = cap.split('.')[0] ?? cap;
  return AREA[head] ?? head.charAt(0).toUpperCase() + head.slice(1);
}

export const NEEDS_SHAPING = 'Only people who shape the project';
export const AGENTS_OFF = 'The owner has switched agents off';
export const needsCapability = (cap: string) => `Needs the ${capabilityArea(cap)} permission on this project`;

/** Why a scope cannot be given here, from the person's own data; null when nothing they hold says no. */
export function scopeReason(s: ScopeRow, ctx: { caps: ReadonlySet<string>; shapes: boolean } | null): string | null {
  if (!ctx) return null;
  if (s.shaper_only && !ctx.shapes) return NEEDS_SHAPING;
  if (s.capability && !ctx.caps.has(s.capability)) return needsCapability(s.capability);
  return null;
}

/** A refusal in plain words: the same words as a disabled scope's reason, so the screen reads one way. */
export function refusalWords(e: unknown, fallback: string): string {
  if (!(e instanceof AgentsApiError)) return fallback;
  const reason = typeof e.details.reason === 'string' ? e.details.reason : '';
  if (reason === 'agent_limit') return 'You already have ten live agents. Revoke one to make another.';
  if (reason === 'needs_shaping') return `${NEEDS_SHAPING}.`;
  if (reason === 'missing_capability' && typeof e.details.capability === 'string') return `${needsCapability(e.details.capability)}.`;
  if (reason === 'agents_off') return `${AGENTS_OFF} on this project.`;
  if (reason === 'direct_needs_owner') return 'Only the person who made the project can let changes apply directly.';
  if (e.code === 'offline') return e.message;
  if (e.code === 'rate_limited') return 'Too many requests. Try again in a moment.';
  if (e.code === 'not_found') return 'That is no longer there. Reload to see what is.';
  return fallback;
}

/** "Last used 5 min ago" or "Not used yet". */
export function lastUsedWords(at: string | null, now: Date): string {
  if (!at) return 'Not used yet';
  const mins = Math.max(0, Math.round((now.getTime() - Date.parse(at)) / 60_000));
  if (mins < 2) return 'Last used just now';
  if (mins < 60) return `Last used ${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `Last used ${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'Last used yesterday' : `Last used ${days} days ago`;
}

/** "Expires 27 Jan" (the year too when it is not this one), or "Expired 3 Jan". */
export function expiryWords(at: string, now: Date): string {
  const d = new Date(at);
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) };
  const day = d.toLocaleDateString(undefined, opts);
  return d.getTime() <= now.getTime() ? `Expired ${day}` : `Expires ${day}`;
}

/** The one line that connects Claude Code to the Cavern's MCP endpoint with this token. */
export function connectLine(origin: string, token: string, kind: 'mcp' | 'api' = 'mcp'): string {
  // A script's agent: the API's own "who am I" call.
  if (kind === 'api') return `curl -H "Authorization: Bearer ${token}" ${origin}/api/v1/me`;
  // Claude Code's own command for the Cavern's MCP server (slice 13, app/api/mcp).
  return `claude mcp add --transport http cavern ${origin}/api/mcp --header "Authorization: Bearer ${token}"`;
}
