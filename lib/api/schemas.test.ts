import { describe, expect, it } from 'vitest';
import { ApiError } from './errors';
import { EventsQuery, parseId, parseQuery } from './schemas';

const fail = (fn: () => unknown) => { try { fn(); } catch (e) { return e as ApiError; } throw new Error('did not throw'); };

describe('query schemas', () => {
  it('accepts the events query', () => {
    expect(parseQuery(EventsQuery, new URLSearchParams('before=12&limit=50'))).toEqual({ before: '12', limit: '50' });
  });

  it('refuses an unknown field and names it', () => {
    const e = fail(() => parseQuery(EventsQuery, new URLSearchParams('since=1')));
    expect(e.status).toBe(400);
    expect(e.details).toMatchObject({ reason: 'unknown_field' });
  });

  it('refuses a repeated field', () => {
    expect(fail(() => parseQuery(EventsQuery, new URLSearchParams('limit=1&limit=2'))).details).toEqual({ reason: 'repeated_field', path: 'limit' });
  });

  it('names a bad value by its own reason', () => {
    expect(fail(() => parseQuery(EventsQuery, new URLSearchParams('limit=ten'), { limit: 'bad_limit' })).details).toEqual({ reason: 'bad_limit', path: 'limit' });
  });

  it('a project id must be a uuid', () => {
    expect(parseId('AAAAAAAA-0000-4000-8000-000000000000')).toBe('aaaaaaaa-0000-4000-8000-000000000000');
    expect(fail(() => parseId('x')).details).toEqual({ reason: 'bad_id', path: 'id' });
  });
});
