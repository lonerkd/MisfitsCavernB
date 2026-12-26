// Request schemas for the product API (build pack slice 2, 2.6). Query strings are read as plain records first, so an
// unknown key is refused with its name rather than silently ignored.
import { z } from 'zod';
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
