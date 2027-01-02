// The product API's one error shape (BACKLOG 3.88, build pack slice 2, 2.4): every endpoint answers a failure as
// { error: { code, message, details, retry_after } }, with a Retry-After header when retry_after is set and an
// X-Request-Id header on every response. `code` and `details.reason` are what clients branch on; `message` is a plain
// sentence for a person.

export type ApiCode =
  | 'invalid' | 'unauthenticated' | 'forbidden' | 'not_found' | 'conflict' | 'stale_cursor' | 'too_large'
  | 'rate_limited' | 'internal' | 'paused' | 'unprocessable';

export const STATUS: Record<ApiCode, number> = {
  invalid: 400, unauthenticated: 401, forbidden: 403, not_found: 404, conflict: 409, stale_cursor: 410, too_large: 413,
  rate_limited: 429, internal: 500, paused: 503, unprocessable: 422,
};

const MESSAGE: Record<ApiCode, string> = {
  invalid: 'The request is not in the expected form.',
  unauthenticated: 'Sign in first.',
  forbidden: 'You can open this project but cannot do this here.',
  not_found: 'Nothing was found here.',
  conflict: 'That cannot be done as things stand.',
  stale_cursor: 'That place in the history has been cleared. Start again from the beginning.',
  too_large: 'The request is too large.',
  rate_limited: 'Too many requests. Try again in a moment.',
  internal: 'Something went wrong on our side.',
  paused: 'The API is paused right now.',
  unprocessable: 'That needs a person who shapes the project to review it.',
};

export interface ApiErrorBody {
  error: { code: ApiCode; message: string; details: Record<string, unknown>; retry_after: number | null };
}

export class ApiError extends Error {
  readonly code: ApiCode;
  readonly details: Record<string, unknown>;
  readonly retryAfter: number | null;
  constructor(code: ApiCode, details: Record<string, unknown> = {}, opts: { message?: string; retryAfter?: number | null } = {}) {
    super(opts.message ?? MESSAGE[code]);
    this.code = code;
    this.details = details;
    this.retryAfter = opts.retryAfter ?? null;
  }
  get status(): number { return STATUS[this.code]; }
  body(): ApiErrorBody {
    return { error: { code: this.code, message: this.message, details: this.details, retry_after: this.retryAfter } };
  }
}

/** A Postgres or PostgREST error from a read or write, mapped to the API's taxonomy. 23505 is a repeat, never passed here. */
export function fromPostgres(err: { code?: string | null; message?: string | null } | null | undefined): ApiError {
  const code = err?.code ?? '';
  const message = err?.message ?? '';
  if (code === '42501') return new ApiError('not_found');
  if (code === 'P0001' && message.includes('intake_daily_cap')) return new ApiError('rate_limited', { reason: 'daily_cap', cap: 500 });
  if (code === '22P02') return new ApiError('invalid', { reason: 'bad_id' });
  if (code === '23514') return new ApiError('invalid', { reason: 'check' });
  return new ApiError('internal');
}

/** What a sandbox function raises, by its message (BACKLOG 3.88 slice 12; build pack 10-13, 3.2's error mapping). */
const SANDBOX_INVALID = new Set(['bad_state', 'bad_op', 'bad_column', 'bad_table', 'bad_name', 'bad_tool', 'bad_mode', 'bad_decision', 'bad_version', 'bad_value', 'empty']);
export function fromSandbox(err: { code?: string | null; message?: string | null } | null | undefined): ApiError {
  const code = err?.code ?? '';
  const message = (err?.message ?? '').trim();
  if (code === 'P0002' || message === 'not_found') return new ApiError('not_found');
  if (code === '42501' && message === 'missing_scope') return new ApiError('forbidden', { reason: 'missing_scope' });
  if (code === '42501' && message === 'needs_review') return new ApiError('unprocessable', { reason: 'needs_review' });
  if (code === '42501' && message === 'not_allowed') return new ApiError('forbidden', { reason: 'not_allowed' });
  if (code === '54000' || message === 'too_many_changes') return new ApiError('too_large', { reason: 'too_many_changes' });
  if (message === 'sandbox_limit') return new ApiError('conflict', { reason: 'sandbox_limit' });
  if (SANDBOX_INVALID.has(message)) return new ApiError('invalid', { reason: message });
  return fromPostgres(err);
}

/** Turn anything thrown in a handler into an ApiError; an unknown throw is internal and its message is never shown. */
export function asApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError('internal');
}
