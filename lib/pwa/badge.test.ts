import { describe, expect, it, vi } from 'vitest';
import { badgeCount, syncAppBadge, type BadgeHost } from './badge';

const host = () => ({ setAppBadge: vi.fn(() => Promise.resolve()), clearAppBadge: vi.fn(() => Promise.resolve()) });

describe('badgeCount', () => {
  it('is a whole number, never below zero', () => {
    expect(badgeCount(3)).toBe(3);
    expect(badgeCount(2.7)).toBe(2);
    expect(badgeCount(-1)).toBe(0);
    expect(badgeCount(Number.NaN)).toBe(0);
  });
});

describe('syncAppBadge', () => {
  it('shows the unread count on the icon', async () => {
    const h = host();
    expect(await syncAppBadge(4, h)).toBe(true);
    expect(h.setAppBadge).toHaveBeenCalledWith(4);
    expect(h.clearAppBadge).not.toHaveBeenCalled();
  });
  it('clears the badge when nothing is unread', async () => {
    const h = host();
    expect(await syncAppBadge(0, h)).toBe(true);
    expect(h.clearAppBadge).toHaveBeenCalled();
    expect(h.setAppBadge).not.toHaveBeenCalled();
  });
  it('does nothing where the Badging API is missing (a browser tab, an older iPhone)', async () => {
    expect(await syncAppBadge(2, {})).toBe(false);
    expect(await syncAppBadge(2, undefined)).toBe(false);
  });
  it('treats a refusal (no permission, not installed) as not taken, never as an error', async () => {
    const h: BadgeHost = { setAppBadge: () => Promise.reject(new Error('NotAllowedError')), clearAppBadge: () => Promise.resolve() };
    expect(await syncAppBadge(2, h)).toBe(false);
  });
});
