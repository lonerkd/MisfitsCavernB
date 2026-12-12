import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { toPayload, unreadCount } from './dispatch';

const n = { id: 'n1', type: 'call_sheet', title: 'Harbor — call sheet · Day 1', body: 'Your call 07:15.', link: '/call/abc' };

describe('toPayload', () => {
  it('title, body, a link inside the app, and the kind as the tag', () => {
    expect(toPayload(n)).toEqual({ id: 'n1', title: 'Harbor — call sheet · Day 1', body: 'Your call 07:15.', link: '/call/abc', tag: 'call_sheet' });
  });
  it('a link that isn’t inside the app (or none) opens home', () => {
    for (const link of ['https://evil.example/x', '//evil.example', 'javascript:alert(1)', null]) expect(toPayload({ ...n, link }).link).toBe('/');
  });
  it('keeps it short, as a lock screen shows it', () => {
    const p = toPayload({ ...n, title: 'T'.repeat(500), body: 'B'.repeat(900) });
    expect(p.title).toHaveLength(120);
    expect(p.body).toHaveLength(300);
    expect(toPayload({ ...n, body: null }).body).toBe('');
  });
});

/** A stand-in that answers a head count, recording the filters it was given. */
function countDb(answer: { count: number | null; error: unknown } | Error) {
  const filters: [string, unknown][] = [];
  let opts: unknown;
  const q = {
    select: (_c: string, o: unknown) => { opts = o; return q; },
    eq: (c: string, v: unknown) => { filters.push([c, v]); return q; },
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => (answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)).then(res, rej),
  };
  return { db: { from: () => q } as unknown as SupabaseClient, filters, opts: () => opts };
}

describe('unreadCount (the installed app\'s icon badge)', () => {
  it('counts this person\'s unread notifications without fetching them', async () => {
    const f = countDb({ count: 5, error: null });
    expect(await unreadCount(f.db, 'u1')).toBe(5);
    expect(f.filters).toEqual([['user_id', 'u1'], ['read', false]]);
    expect(f.opts()).toEqual({ count: 'exact', head: true });
  });
  it('leaves the badge alone (undefined) when the count fails', async () => {
    expect(await unreadCount(countDb({ count: null, error: { message: 'x' } }).db, 'u1')).toBeUndefined();
    expect(await unreadCount(countDb(new Error('network')).db, 'u1')).toBeUndefined();
  });
});
