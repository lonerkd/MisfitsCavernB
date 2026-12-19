import { describe, expect, it } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { accountChangeFilter, signInNeedsLog } from './auth-change';

const session = (id: string, at = '2026-12-19T09:00:00Z') => ({ user: { id, last_sign_in_at: at } }) as unknown as Session;

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
}

describe('accountChangeFilter', () => {
  it('ignores the SIGNED_IN repeated for the session the page opened with', () => {
    const changed = accountChangeFilter();
    expect(changed('INITIAL_SESSION', session('u1'))).toBe(false);
    expect(changed('SIGNED_IN', session('u1'))).toBe(false);
    expect(changed('SIGNED_IN', session('u1'))).toBe(false); // back to the tab
    expect(changed('TOKEN_REFRESHED', session('u1'))).toBe(false);
  });

  it('reports a sign-in on the page, a switch of account and a sign-out', () => {
    const changed = accountChangeFilter();
    expect(changed('INITIAL_SESSION', null)).toBe(false);
    expect(changed('SIGNED_IN', session('u1'))).toBe(true);
    expect(changed('SIGNED_IN', session('u1'))).toBe(false);
    expect(changed('SIGNED_IN', session('u2'))).toBe(true);
    expect(changed('SIGNED_OUT', null)).toBe(true);
    expect(changed('SIGNED_OUT', null)).toBe(false);
  });

  it('keeps each subscriber apart', () => {
    const a = accountChangeFilter();
    const b = accountChangeFilter();
    a('INITIAL_SESSION', null);
    b('INITIAL_SESSION', null);
    expect(a('SIGNED_IN', session('u1'))).toBe(true);
    expect(b('SIGNED_IN', session('u1'))).toBe(true);
  });
});

describe('signInNeedsLog', () => {
  it('logs a sign-in once, however many page loads see it', () => {
    const store = memory();
    expect(signInNeedsLog(session('u1'), store)).toBe(true);
    expect(signInNeedsLog(session('u1'), store)).toBe(false);
    expect(signInNeedsLog(session('u1'), store)).toBe(false);
  });

  it('logs the next real sign-in, and another account’s', () => {
    const store = memory();
    signInNeedsLog(session('u1'), store);
    expect(signInNeedsLog(session('u1', '2026-12-20T08:00:00Z'), store)).toBe(true);
    expect(signInNeedsLog(session('u2', '2026-12-20T08:00:00Z'), store)).toBe(true);
  });

  it('logs nothing without a session', () => {
    expect(signInNeedsLog(null, memory())).toBe(false);
  });
});
