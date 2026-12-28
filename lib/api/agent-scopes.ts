// What each agent scope means to a person (BACKLOG 3.88 slice 10b; build pack 10-13, 1.5): a mirror of the rows of
// internal.api_scopes (20261227000500_agents), which signed-in callers cannot read. The label is what the screens show;
// `capability` and `shaper_only` say why a grant is refused (agent_grant answers only `not_allowed`). A parity test reads
// the migration's INSERT, so a scope added there without a line here fails.
import { AGENT_SCOPES, type AgentScope } from './table-scopes';

export interface ScopeInfo {
  label: string;
  /** The capability the granting person must hold on the project, or null when any member may grant it. */
  capability: string | null;
  /** Only people who shape the project may grant it. */
  shaper_only: boolean;
}

export const SCOPE_INFO: Record<AgentScope, ScopeInfo> = {
  'project.read': { label: 'Read the project\'s things, links and summary', capability: null, shaper_only: false },
  'events.read': { label: 'Read the project\'s change log', capability: null, shaper_only: true },
  'items.read': { label: 'Read things and links', capability: null, shaper_only: false },
  'items.write': { label: 'Propose things and links', capability: null, shaper_only: false },
  'library.read': { label: 'Read the Library and boards', capability: null, shaper_only: false },
  'library.write': { label: 'Propose Library and board changes', capability: 'media.write', shaper_only: false },
  'script.read': { label: 'Read scripts and scenes', capability: null, shaper_only: false },
  'script.write': { label: 'Propose script and scene changes', capability: 'script.write', shaper_only: false },
  'breakdown.read': { label: 'Read the breakdown', capability: null, shaper_only: false },
  'breakdown.write': { label: 'Propose breakdown changes', capability: 'breakdown.write', shaper_only: false },
  'schedule.read': { label: 'Read the schedule', capability: null, shaper_only: false },
  'schedule.write': { label: 'Propose schedule changes', capability: 'schedule.write', shaper_only: false },
  'budget.read': { label: 'Read the budget', capability: 'budget.read', shaper_only: false },
  'budget.write': { label: 'Propose budget changes', capability: 'budget.write', shaper_only: false },
  'intake.read': { label: 'Read my own intake on this project', capability: null, shaper_only: false },
  'intake.write': { label: 'Add to my own intake on this project', capability: null, shaper_only: false },
};

export function isAgentScope(s: string): s is AgentScope {
  return (AGENT_SCOPES as readonly string[]).includes(s);
}

/** The label for a scope, or the scope itself for one this mirror does not know (an older or newer database). */
export function scopeLabel(s: string): string {
  return isAgentScope(s) ? SCOPE_INFO[s].label : s;
}

/** Every scope with its label, in the order of AGENT_SCOPES, for the screens. */
export function scopeList(): Array<{ scope: AgentScope } & ScopeInfo> {
  return AGENT_SCOPES.map((scope) => ({ scope, ...SCOPE_INFO[scope] }));
}

/** The project setting `agents`: who may bring agents onto a project. */
export const AGENT_POLICIES = ['members', 'owner', 'off'] as const;
export type AgentPolicy = (typeof AGENT_POLICIES)[number];

/** internal.agent_default_policy(): the default while a project's creator has not chosen (owner decision O6). */
export const AGENT_DEFAULT_POLICY: AgentPolicy = 'members';

/**
 * internal.agent_policy, read from a project's settings: the default when the key is absent, the value when it is one of
 * the three, and `off` for anything else (fail closed, as the database does).
 */
export function policyOf(settings: unknown): { policy: AgentPolicy; is_default: boolean } {
  const v = settings && typeof settings === 'object' && !Array.isArray(settings) ? (settings as Record<string, unknown>).agents : undefined;
  if (v === undefined || v === null) return { policy: AGENT_DEFAULT_POLICY, is_default: true };
  return { policy: (AGENT_POLICIES as readonly unknown[]).includes(v) ? (v as AgentPolicy) : 'off', is_default: false };
}
