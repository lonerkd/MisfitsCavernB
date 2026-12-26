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
