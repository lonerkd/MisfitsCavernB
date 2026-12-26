import { describe, expect, it } from 'vitest';
import { ApiError } from './errors';
import { EventsQuery, parseId, parseIntakeBody, parseQuery } from './schemas';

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

describe('the intake body', () => {
  it('reads items and an allowed source', () => {
    expect(parseIntakeBody('{"items":["a","b"],"source":"share"}')).toEqual({ items: ['a', 'b'], source: 'share' });
    expect(parseIntakeBody('{"items":["a"]}')).toEqual({ items: ['a'] });
  });

  it('never takes api or mcp as a source from a body', () => {
    for (const source of ['api', 'mcp', 'other']) {
      expect(fail(() => parseIntakeBody(JSON.stringify({ items: ['a'], source }))).details).toEqual({ reason: 'bad_source', path: 'source' });
    }
  });

  it('names what is wrong', () => {
    expect(fail(() => parseIntakeBody('not json')).details).toEqual({ reason: 'not_json' });
    expect(fail(() => parseIntakeBody('{"items":[]}')).details).toEqual({ reason: 'items_empty', path: 'items' });
    expect(fail(() => parseIntakeBody('{"items":["a",2]}')).details).toEqual({ reason: 'item_not_string', path: 'items.1' });
    expect(fail(() => parseIntakeBody('{"items":["a"],"tags":["x"]}')).details).toMatchObject({ reason: 'unknown_field', path: 'tags' });
    expect(fail(() => parseIntakeBody('{}')).details).toMatchObject({ path: 'items' });
  });

  it('more than fifty items is a 413 that says how many came', () => {
    const e = fail(() => parseIntakeBody(JSON.stringify({ items: Array.from({ length: 51 }, (_, i) => `n${i}`) })));
    expect(e.status).toBe(413);
    expect(e.details).toEqual({ reason: 'items', max: 50, got: 51 });
  });
});
