import { describe, it, expect } from 'vitest';
import { authNextCookie, clearAuthNextCookie, recalledAuthTarget, safeRedirectTarget } from './redirect';

describe('safeRedirectTarget', () => {
  it('keeps a plain same-origin path', () => {
    expect(safeRedirectTarget('/studio')).toBe('/studio');
    expect(safeRedirectTarget('/projects/abc')).toBe('/projects/abc');
  });

  it('keeps the query — the suite’s deep links live there', () => {
    expect(safeRedirectTarget('/studio?tab=production&view=cast')).toBe('/studio?tab=production&view=cast');
    expect(safeRedirectTarget('/shared/xyz?from=link')).toBe('/shared/xyz?from=link');
  });

  it('falls back home when there is no target', () => {
    expect(safeRedirectTarget('')).toBe('/');
    expect(safeRedirectTarget(null)).toBe('/');
    expect(safeRedirectTarget(undefined)).toBe('/');
  });

  it('refuses protocol-relative and off-site addresses', () => {
    expect(safeRedirectTarget('//evil.example')).toBe('/');
    expect(safeRedirectTarget('https://evil.example/studio')).toBe('/');
    expect(safeRedirectTarget('studio')).toBe('/');
  });

  it('refuses a backslash or a control character, which a browser would turn into another site', () => {
    expect(safeRedirectTarget('/\\evil.example')).toBe('/');
    expect(safeRedirectTarget('/\\/evil.example')).toBe('/');
    expect(safeRedirectTarget('/\t/evil.example')).toBe('/');
    expect(safeRedirectTarget('/\n/evil.example')).toBe('/');
    expect(safeRedirectTarget('/studio\u0000')).toBe('/');
  });

  it('keeps a path with an encoded slash, which stays on this site', () => {
    expect(safeRedirectTarget('/studio%2Fnotes')).toBe('/studio%2Fnotes');
  });

  it('refuses to loop back into the auth pages', () => {
    expect(safeRedirectTarget('/auth')).toBe('/');
    expect(safeRedirectTarget('/auth?redirect=/studio')).toBe('/');
    expect(safeRedirectTarget('/auth/callback')).toBe('/');
  });
});

describe('the destination cookie', () => {
  it('round-trips: what the sign-in page remembers, the callback recalls', () => {
    const target = '/studio?tab=production&view=cast';
    // document.cookie hands back only the name=value pair, among any others.
    const pair = authNextCookie(target).split(';')[0];
    expect(recalledAuthTarget(`sb-token=abc; ${pair}; theme=dark`)).toBe(target);
  });

  it('recalls home when nothing was remembered', () => {
    expect(recalledAuthTarget('')).toBe('/');
    expect(recalledAuthTarget('sb-token=abc; theme=dark')).toBe('/');
  });

  it('recalls home for a tampered or malformed value', () => {
    expect(recalledAuthTarget(`mc-auth-next=${encodeURIComponent('//evil.example')}`)).toBe('/');
    expect(recalledAuthTarget(`mc-auth-next=${encodeURIComponent('/auth')}`)).toBe('/');
    expect(recalledAuthTarget('mc-auth-next=%E0%A4%A')).toBe('/');
  });

  it('is short-lived, site-wide and cleared by an expired line', () => {
    expect(authNextCookie('/studio')).toContain('max-age=600');
    expect(authNextCookie('/studio')).toContain('path=/');
    expect(clearAuthNextCookie()).toContain('max-age=0');
  });
});
