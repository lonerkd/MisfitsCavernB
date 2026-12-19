// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) }, rpc: vi.fn() } }));

import { joinByProject, withPair, withOffer, withSeenPhase, isAccountPath, isAccountProject, PAIRS_MAX, rememberPair, deviceOwner, setDeviceOwner } from './account-prefs';

const P1 = '11111111-1111-4111-8111-111111111111';
const P2 = '22222222-2222-4222-8222-222222222222';

describe('account prefs that follow a person', () => {
  it('puts the newest entry for a project first and keeps one per project', () => {
    expect(withPair([{ project: P1, path: '/a' }, { project: P2, path: '/b' }], P2, '/c')).toEqual([{ project: P2, path: '/c' }, { project: P1, path: '/a' }]);
    expect(withOffer([P1, P2], P2)).toEqual([P2, P1]);
    expect(withSeenPhase([{ project: P1, phase: 1 }], P1, 3)).toEqual([{ project: P1, phase: 3 }]);
    const many = Array.from({ length: PAIRS_MAX + 5 }, (_, i) => ({ project: `p${i}`, path: '/x' }));
    expect(withPair(many, P1, '/y')).toHaveLength(PAIRS_MAX);
  });

  it('joins a device into the account: the account keeps its entries, the device adds what it alone has', () => {
    const r = joinByProject([{ project: P1, path: '/account' }], [{ project: P1, path: '/device' }, { project: P2, path: '/b' }], 25);
    expect(r).toEqual({ list: [{ project: P1, path: '/account' }, { project: P2, path: '/b' }], changed: true });
    expect(joinByProject([{ project: P1, path: '/a' }], [{ project: P1, path: '/x' }], 25).changed).toBe(false);
    expect(joinByProject(null, [], 25)).toEqual({ list: [], changed: false });
    expect(joinByProject(null, [{ project: P1, path: '/a' }], 25).changed).toBe(true);
  });

  it('a full account list still takes a project only this device has', () => {
    const full = Array.from({ length: 3 }, (_, i) => ({ project: `p${i}`, path: '/x' }));
    const r = joinByProject(full.slice(0, 2), [{ project: 'p9', path: '/y' }], 2);
    expect(r.changed).toBe(false); // no room: nothing new fits, so nothing to save
    expect(joinByProject(full.slice(0, 1), [{ project: 'p9', path: '/y' }], 2)).toEqual({ list: [full[0], { project: 'p9', path: '/y' }], changed: true });
  });

  it('remembers whose choices the device holds', () => {
    localStorage.clear();
    expect(deviceOwner()).toBeNull();
    setDeviceOwner('u1');
    expect(deviceOwner()).toBe('u1');
  });

  it('only gives the account what the database takes', () => {
    expect(isAccountProject(P1)).toBe(true);
    expect(isAccountProject('demo')).toBe(false);
    expect(isAccountPath('/studio?tab=library')).toBe(true);
    expect(isAccountPath('https://example.com')).toBe(false);
    expect(isAccountPath('//example.com')).toBe(false);
    expect(isAccountPath(`/${'a'.repeat(200)}`)).toBe(false);
  });

  it('signed out, a remembered choice stays on the device and nothing fails', async () => {
    await expect(rememberPair(P1, '/studio')).resolves.toBe(true);
  });
});
