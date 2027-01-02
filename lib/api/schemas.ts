// Request schemas for the product API (build pack slice 2, 2.6). Query strings are read as plain records first, so an
// unknown key is refused with its name rather than silently ignored.
import { z } from 'zod';
import { AGENT_POLICIES } from './agent-scopes';
import { ApiError } from './errors';

export const UuidParam = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

export const EventsQuery = z.strictObject({
  after: z.string().min(1).max(200).optional(),
  before: z.string().regex(/^\d{1,18}$/).optional(),
  limit: z.string().regex(/^\d{1,4}$/).optional(),
});
export type EventsQuery = z.infer<typeof EventsQuery>;

const Limit = z.string().regex(/^\d{1,4}$/).optional();
const Cursor = z.string().min(1).max(200).optional();
const Kind = z.string().regex(/^[a-z][a-z0-9_]{1,31}$/).optional();

export const ProjectsQuery = z.strictObject({ limit: Limit, cursor: Cursor, archived: z.enum(['exclude', 'include']).optional() });
export const EntitiesQuery = z.strictObject({ kind: Kind, q: z.string().min(1).max(100).optional(), limit: Limit, cursor: Cursor });
export const LinksQuery = z.strictObject({ entity: UuidParam.optional(), kind: z.string().min(1).max(40).optional(), limit: Limit, cursor: Cursor });
export const ItemsQuery = z.strictObject({ kind: Kind, limit: Limit, cursor: Cursor });
export const NoQuery = z.strictObject({});
const Int = z.string().regex(/^\d{1,6}$/).optional();
export const PageQuery = z.strictObject({ limit: Limit, cursor: Cursor });
export const ScenesQuery = z.strictObject({ script: UuidParam.optional(), from: Int, to: Int, limit: Limit });
export const LibraryQuery = z.strictObject({ kind: z.string().min(1).max(32).optional(), board: z.string().min(1).max(100).optional(), limit: Limit, cursor: Cursor });
export const BreakdownQuery = z.strictObject({ scene: UuidParam.optional() });

/** The reasons each list query names when a value is wrong. */
export const LIST_REASONS = { limit: 'bad_limit', cursor: 'bad_cursor', kind: 'bad_kind', q: 'bad_query', entity: 'bad_id', archived: 'bad_archived', script: 'bad_id', scene: 'bad_id', from: 'bad_range', to: 'bad_range', board: 'bad_board' };

/** A list's page size: 1 to 200, default 50. */
export function pageSize(raw: string | undefined): number {
  if (raw === undefined) return 50;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new ApiError('invalid', { reason: 'bad_limit', path: 'limit' });
  return Math.min(n, 200);
}

/** A search term for `ilike`, with its own `%`, `_` and backslash taken literally. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Parse a URLSearchParams against a strict schema; a repeated key or an unknown one is a 400 naming it. */
export function parseQuery<T extends z.ZodType>(schema: T, params: URLSearchParams, reasons: Record<string, string> = {}): z.infer<T> {
  const raw: Record<string, string> = {};
  for (const [k, v] of params) {
    if (k in raw) throw new ApiError('invalid', { reason: 'repeated_field', path: k });
    raw[k] = v;
  }
  const out = schema.safeParse(raw);
  if (out.success) return out.data;
  const issue = out.error.issues[0];
  const path = issue?.path.map(String).join('.') || (issue && 'keys' in issue ? String((issue as { keys: string[] }).keys[0]) : '');
  const unknown = issue?.code === 'unrecognized_keys';
  throw new ApiError('invalid', { reason: unknown ? 'unknown_field' : (reasons[path] ?? 'invalid'), path });
}

export function parseId(raw: string): string {
  if (!UuidParam.safeParse(raw).success) throw new ApiError('invalid', { reason: 'bad_id', path: 'id' });
  return raw.toLowerCase();
}

/** Where a batch of intake came from, as a client may say it. `api` is the default; `api` and `mcp` are set by the server. */
export const INTAKE_SOURCES = ['paste', 'capture', 'share', 'import'] as const;
export const MAX_INTAKE_ITEMS = 50;

export const IntakeAddBody = z.strictObject({
  items: z.array(z.string()).min(1),
  source: z.enum(INTAKE_SOURCES).optional(),
});
export type IntakeAddBody = z.infer<typeof IntakeAddBody>;

export const IntakeListQuery = z.strictObject({
  view: z.enum(['sparks', 'all']).optional(),
  state: z.enum(['kept', 'promoted', 'dismissed', 'all']).optional(),
  limit: z.string().regex(/^\d{1,4}$/).optional(),
  cursor: z.string().min(1).max(300).optional(),
});
export type IntakeListQuery = z.infer<typeof IntakeListQuery>;

/**
 * Parse an intake batch from a JSON body already read as text: a body that is not JSON, an unknown field, an item that
 * is not a string or a source outside the list is a 400 naming it; more than 50 items is a 413 that says how many came.
 */
export function parseIntakeBody(text: string): IntakeAddBody {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new ApiError('invalid', { reason: 'not_json' }); }
  const items = (json as { items?: unknown } | null)?.items;
  if (Array.isArray(items) && items.length > MAX_INTAKE_ITEMS) {
    throw new ApiError('too_large', { reason: 'items', max: MAX_INTAKE_ITEMS, got: items.length });
  }
  const out = IntakeAddBody.safeParse(json);
  if (out.success) return out.data;
  const issue = out.error.issues[0];
  const path = issue?.path.map(String).join('.') ?? '';
  let reason = 'invalid';
  if (issue?.code === 'unrecognized_keys') reason = 'unknown_field';
  else if (path === 'source') reason = 'bad_source';
  else if (path === 'items' && Array.isArray(items) && items.length === 0) reason = 'items_empty';
  else if (path.startsWith('items.')) reason = 'item_not_string';
  const unknownKey = issue && 'keys' in issue ? String((issue as { keys: string[] }).keys[0]) : '';
  throw new ApiError('invalid', { reason, path: path || unknownKey || 'items' });
}

/** The states a person may set on their own intake item; promotion has its own route. */
export const INTAKE_SETTABLE_STATES = ['kept', 'dismissed'] as const;
export const IntakePatchBody = z.strictObject({ state: z.enum(INTAKE_SETTABLE_STATES) });
export type IntakePatchBody = z.infer<typeof IntakePatchBody>;

/** Parse a dismiss or restore body: not JSON, an unknown field or a state outside the two is a 400 naming it. */
export function parseIntakePatch(text: string): IntakePatchBody {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new ApiError('invalid', { reason: 'not_json' }); }
  const out = IntakePatchBody.safeParse(json);
  if (out.success) return out.data;
  const issue = out.error.issues[0];
  if (issue?.code === 'unrecognized_keys') {
    throw new ApiError('invalid', { reason: 'unknown_field', path: String((issue as { keys: string[] }).keys[0] ?? '') });
  }
  throw new ApiError('invalid', { reason: 'bad_state', path: 'state' });
}

/** What a kept item can become in the project (build pack slice 5): an item of the spark kind, a Library link or a Library note. */
export const PROMOTE_AS = ['spark', 'reference', 'note'] as const;
export const MAX_PROMOTE_BODY = 4096;
export const IntakePromoteBody = z.strictObject({
  as: z.enum(PROMOTE_AS),
  label: z.string().max(1000).optional(),
});
export type IntakePromoteBody = z.infer<typeof IntakePromoteBody>;

/** Parse a promote body: over 4 KB is 413; not JSON, an unknown field, a bad `as` or a label that is empty or over 200 characters after trimming is a 400 naming it. */
export function parseIntakePromote(text: string): IntakePromoteBody {
  if (Buffer.byteLength(text, 'utf8') > MAX_PROMOTE_BODY) throw new ApiError('too_large', { reason: 'body', max: MAX_PROMOTE_BODY });
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new ApiError('invalid', { reason: 'not_json' }); }
  const out = IntakePromoteBody.safeParse(json);
  if (!out.success) {
    const issue = out.error.issues[0];
    if (issue?.code === 'unrecognized_keys') {
      throw new ApiError('invalid', { reason: 'unknown_field', path: String((issue as { keys: string[] }).keys[0] ?? '') });
    }
    const path = issue?.path.map(String).join('.') || 'as';
    throw new ApiError('invalid', { reason: path === 'label' ? 'bad_label' : 'bad_as', path });
  }
  if (out.data.label !== undefined) {
    const label = out.data.label.replace(/\s+/g, ' ').trim();
    if (label.length < 1 || [...label].length > 200) throw new ApiError('invalid', { reason: 'bad_label', path: 'label' });
    return { ...out.data, label };
  }
  return out.data;
}

export const ProvenanceQuery = z.strictObject({ depth: z.string().regex(/^[1-6]$/).optional() });

/** Parse a JSON body against a strict schema: not JSON, an unknown field or a bad value is a 400 naming it. */
export function parseBody<T extends z.ZodType>(schema: T, text: string, reasons: Record<string, string>): z.infer<T> {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new ApiError('invalid', { reason: 'not_json' }); }
  const out = schema.safeParse(json);
  if (out.success) return out.data;
  const issue = out.error.issues[0];
  if (issue?.code === 'unrecognized_keys') {
    throw new ApiError('invalid', { reason: 'unknown_field', path: String((issue as { keys: string[] }).keys[0] ?? '') });
  }
  const path = issue?.path.map(String).join('.') ?? '';
  throw new ApiError('invalid', { reason: reasons[path] ?? 'invalid', path });
}

/** A new agent (build pack 10-13, 1.5): a name of 1 to 60 characters after trimming, where it is used, and 1 to 90 days (30). */
export const AGENT_KINDS = ['mcp', 'api'] as const;
export const AgentCreateBody = z.strictObject({
  name: z.string().trim().min(1).max(60),
  kind: z.enum(AGENT_KINDS),
  days: z.number().int().min(1).max(90).default(30),
});
export type AgentCreateBody = z.infer<typeof AgentCreateBody>;
export function parseAgentCreate(text: string): AgentCreateBody {
  return parseBody(AgentCreateBody, text, { name: 'bad_name', kind: 'bad_kind', days: 'bad_days' });
}

/** One scope on one project for an agent; `apply_mode` defaults to review (agent_grant's own default). */
export const AgentGrantBody = z.strictObject({
  project_id: UuidParam.transform((s) => s.toLowerCase()),
  scope: z.string().regex(/^[a-z]+\.(read|write)$/),
  apply_mode: z.enum(['review', 'direct']).optional(),
});
export type AgentGrantBody = z.infer<typeof AgentGrantBody>;
export function parseAgentGrant(text: string): AgentGrantBody {
  return parseBody(AgentGrantBody, text, { project_id: 'bad_id', scope: 'unknown_scope', apply_mode: 'bad_apply_mode' });
}

export const AgentUngrantQuery = z.strictObject({ project: UuidParam, scope: z.string().regex(/^[a-z]+\.(read|write)$/) });
export const AGENT_UNGRANT_REASONS = { project: 'bad_id', scope: 'unknown_scope' };

/** Who may bring agents onto a project: the project setting `agents`. */
export const AgentPolicyBody = z.strictObject({ policy: z.enum(AGENT_POLICIES) });
export type AgentPolicyBody = z.infer<typeof AgentPolicyBody>;
export function parseAgentPolicy(text: string): AgentPolicyBody {
  return parseBody(AgentPolicyBody, text, { policy: 'bad_policy' });
}

// Sandboxes (BACKLOG 3.88 slice 12; build pack 10-13, 3.2). The database checks every table, column and state; these
// only keep the shapes to what the functions take, so a wrong shape is a 400 before any call.
export const SandboxesQuery = z.strictObject({
  state: z.enum(['open', 'in_review', 'merged', 'rejected', 'abandoned', 'expired']).optional(),
  limit: Limit, cursor: Cursor,
});
export const SANDBOXES_REASONS = { state: 'bad_state', limit: 'bad_limit', cursor: 'bad_cursor' };
export const SandboxOpenBody = z.strictObject({
  name: z.string().trim().min(1).max(80),
  tools: z.array(z.string().regex(/^[a-z][a-z0-9_]{1,31}$/)).min(1).max(8).optional(),
});
export const SandboxVersionsBody = z.strictObject({
  rows: z.array(z.strictObject({ table: z.string().regex(/^[a-z_]{1,63}$/), ids: z.array(UuidParam).max(200) })).min(1).max(10),
});
export const MAX_STAGED_PER_CALL = 100;
const StagedChange = z.strictObject({
  table: z.string().regex(/^[a-z_]{1,63}$/),
  row_id: UuidParam,
  op: z.enum(['insert', 'update', 'delete']),
  base_event: z.number().int().min(0).optional(),
  base: z.record(z.string(), z.unknown()).optional(),
  patch: z.record(z.string(), z.unknown()).default({}),
});
export const SandboxStageBody = z.strictObject({ changes: z.array(StagedChange).min(1) });
export const SandboxShareBody = z.strictObject({ shared: z.boolean() });
export const SandboxSubmitBody = z.strictObject({ mode: z.enum(['apply', 'review']).default('review') });
export const SandboxDecideBody = z.strictObject({ decision: z.enum(['apply', 'reject']), note: z.string().max(500).optional() });
export type SandboxStageBody = z.infer<typeof SandboxStageBody>;
