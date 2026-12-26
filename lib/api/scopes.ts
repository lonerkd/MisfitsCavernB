// The scope each endpoint will need once agents exist (build pack slice 2, 2.5). A person passes every scope: what they
// reach is decided by RLS on their own session. Anything else is refused, so the check is in every handler already.
import { ApiError } from './errors';
import type { Principal } from './principal';

export const ENDPOINT_SCOPES = {
  'intake.add': 'intake.write',
  'intake.list': 'intake.read',
  'intake.remove': 'intake.write',
  'intake.unfurl': 'intake.write',
  'intake.state': 'intake.write',
  // Promotion is a person's deliberate press: no agent may promote, whatever it holds (build pack slice 5, 2.4).
  'intake.promote': 'intake.write',
  'provenance.get': 'project.read',
  'events.list': 'events.read',
  me: 'me',
  'projects.list': 'projects.list',
  'project.summary': 'project.read',
  'entities.list': 'project.read',
  'entities.get': 'project.read',
  'links.list': 'items.read',
  'items.list': 'items.read',
  'scripts.list': 'script.read',
  'script.get': 'script.read',
  'script.scenes': 'script.read',
  'library.list': 'library.read',
  'library.get': 'library.read',
  'breakdown.list': 'breakdown.read',
  'schedule.day': 'schedule.read',
  'budget.summary': 'budget.read',
} as const;

export type Endpoint = keyof typeof ENDPOINT_SCOPES;

/** Endpoints no agent may call, whatever it holds: promoting a spark and dismissing or restoring one are a person's own presses. */
export const PERSON_ONLY: ReadonlySet<Endpoint> = new Set<Endpoint>(['intake.promote', 'intake.state']);

/**
 * A person passes every scope: what they reach is decided by RLS on their own session. An agent is refused a person-only
 * endpoint; elsewhere its grants are checked before the handler runs (agentGate in lib/api/caller.ts) and again by the
 * database's per-table agent rules. Anything else is refused.
 */
export function requireScope(principal: Principal | { kind: string }, endpoint: Endpoint): void {
  if (principal.kind === 'person') return;
  if (PERSON_ONLY.has(endpoint)) throw new ApiError('forbidden', { reason: 'people_only' });
  if (principal.kind === 'agent' && 'agentId' in principal) return;
  throw new ApiError('forbidden', { reason: 'missing_scope', scope: ENDPOINT_SCOPES[endpoint] });
}
