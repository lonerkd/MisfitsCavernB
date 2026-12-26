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
