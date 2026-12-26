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

export function requireScope(principal: Principal | { kind: string }, endpoint: Endpoint): void {
  if (principal.kind === 'person') return;
  throw new ApiError('forbidden', { reason: 'missing_scope', scope: ENDPOINT_SCOPES[endpoint] });
}
