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
