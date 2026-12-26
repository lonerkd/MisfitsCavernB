import { describe, expect, it } from 'vitest';
import { ApiError, STATUS, asApiError, fromPostgres } from './errors';

describe('the API error shape', () => {
  it('every code has its status', () => {
    expect(STATUS).toEqual({ invalid: 400, unauthenticated: 401, forbidden: 403, not_found: 404, stale_cursor: 410, too_large: 413, rate_limited: 429, internal: 500, paused: 503 });
    for (const code of Object.keys(STATUS) as (keyof typeof STATUS)[]) expect(new ApiError(code).status).toBe(STATUS[code]);
  });

  it('answers one body shape with a plain message', () => {
    const e = new ApiError('rate_limited', { reason: 'minute' }, { retryAfter: 23 });
    expect(e.body()).toEqual({ error: { code: 'rate_limited', message: 'Too many requests. Try again in a moment.', details: { reason: 'minute' }, retry_after: 23 } });
  });

  it('maps 42501 to 404 so a refusal never says what exists', () => {
    expect(fromPostgres({ code: '42501', message: 'permission denied' }).status).toBe(404);
  });

  it('maps intake_daily_cap to 429 daily_cap', () => {
    const e = fromPostgres({ code: 'P0001', message: 'intake_daily_cap' });
    expect(e.status).toBe(429);
    expect(e.details).toMatchObject({ reason: 'daily_cap' });
  });

  it('maps a bad uuid to 400 bad_id, a token the database refuses to 503, and anything else to 500', () => {
    expect(fromPostgres({ code: '22P02' }).details).toEqual({ reason: 'bad_id' });
    expect(fromPostgres({ code: 'PGRST301' })).toMatchObject({ status: 503, details: { reason: 'signing_rejected' } });
    expect(fromPostgres({ code: 'PGRST999' }).status).toBe(500);
    expect(fromPostgres(null).status).toBe(500);
  });

  it('an unknown throw is internal and its message is never passed on', () => {
    const e = asApiError(new Error('select * from secret_table'));
    expect(e.code).toBe('internal');
    expect(e.body().error.message).not.toContain('secret');
  });
});
