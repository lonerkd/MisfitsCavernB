import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { FEATURE_SCOPES, featuresIn, isGoogleFeature, parseGrantedScopes, scopesFor } from './scopes';
import { pkce, readState, safeBack, seal, signState, unseal } from './seal';
import { authUrl } from './oauth';
import { googleMapsKey, googleOAuthConfig } from './config';
import { googleOutcomeMessage } from './client';

const KEY = 'a-test-key-that-is-long-enough';

describe('scopes', () => {
  it('asks for identity plus only the features named, without repeats', () => {
    expect(scopesFor([])).toEqual(['openid', 'email']);
    expect(scopesFor(['meet', 'meet'])).toEqual(['openid', 'email', ...FEATURE_SCOPES.meet]);
  });
  it('never asks for a scope that can read or send mail, contacts or the calendar', () => {
    const all = scopesFor(['meet']);
    expect(all.some((s) => /gmail|mail\.google\.com|contacts|calendar/.test(s))).toBe(false);
  });
  it('reads which features a grant switches on', () => {
    const granted = parseGrantedScopes(`openid  https://www.googleapis.com/auth/userinfo.email ${FEATURE_SCOPES.meet[0]}`);
    expect(featuresIn(granted)).toEqual(['meet']);
    expect(featuresIn(parseGrantedScopes(null))).toEqual([]);
  });
  it('knows its own features only', () => {
    expect(isGoogleFeature('meet')).toBe(true);
    expect(isGoogleFeature('gmail')).toBe(false);
    expect(isGoogleFeature('contacts')).toBe(false);
    expect(isGoogleFeature('drive')).toBe(false);
    expect(isGoogleFeature('toString')).toBe(false);
  });
});

describe('seal', () => {
  it('round-trips and differs each time', () => {
    const a = seal('1//refresh-token', KEY);
    expect(a).not.toContain('refresh');
    expect(seal('1//refresh-token', KEY)).not.toBe(a);
    expect(unseal(a, KEY)).toBe('1//refresh-token');
  });
  it('refuses a wrong key or a changed value', () => {
    const a = seal('secret', KEY);
    expect(unseal(a, 'another-key-that-is-long-enough')).toBeNull();
    const parts = a.split('.');
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith('AA') ? 'BB' : 'AA');
    expect(unseal(parts.join('.'), KEY)).toBeNull();
    expect(unseal('nonsense', KEY)).toBeNull();
  });
  it('refuses a short key', () => {
    expect(() => seal('x', 'short')).toThrow();
  });
});

describe('sign-in state', () => {
  const state = { uid: 'u1', verifier: 'v', nonce: 'n', back: '/settings', exp: Date.now() + 60_000 };
  it('reads back what it signed', () => {
    expect(readState(signState(state, KEY), KEY)).toEqual(state);
  });
  it('refuses a forged, expired or missing cookie', () => {
    const signed = signState(state, KEY);
    expect(readState(signed, 'another-key-that-is-long-enough')).toBeNull();
    expect(readState(signed, KEY, state.exp + 1)).toBeNull();
    expect(readState(undefined, KEY)).toBeNull();
    const [body, mac] = signed.split('.');
    const other = Buffer.from(JSON.stringify({ ...state, uid: 'u2' })).toString('base64url');
    expect(readState(`${other}.${mac}`, KEY)).toBeNull();
    expect(body).toBeTruthy();
  });
  it('only sends the person back inside the site', () => {
    expect(safeBack('/studio?x=1')).toBe('/studio?x=1');
    expect(safeBack('//evil.example')).toBe('/settings');
    expect(safeBack('https://evil.example')).toBe('/settings');
    expect(safeBack('/\\evil.example')).toBe('/settings');
    expect(safeBack(42)).toBe('/settings');
    expect(safeBack('/\t/evil.example')).toBe('/settings');
    expect(safeBack('/\n/evil.example')).toBe('/settings');
    expect(safeBack('/x\\y')).toBe('/settings');
  });
});

describe('oauth', () => {
  it('builds a PKCE, offline, incremental consent address', () => {
    const { verifier, challenge } = pkce();
    expect(challenge).toBe(createHash('sha256').update(verifier).digest('base64url'));
    const u = new URL(authUrl({ clientId: 'cid', redirectUri: 'https://x.test/api/google/callback', scopes: scopesFor(['meet']), state: 's', challenge, loginHint: 'a@b.test' }));
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    expect(u.searchParams.get('access_type')).toBe('offline');
    expect(u.searchParams.get('include_granted_scopes')).toBe('true');
    expect(u.searchParams.get('scope')).toBe(`openid email ${FEATURE_SCOPES.meet[0]}`);
    expect(u.searchParams.get('login_hint')).toBe('a@b.test');
  });
});

describe('config', () => {
  it('is off until every secret is set', () => {
    expect(googleOAuthConfig({})).toBeNull();
    expect(googleOAuthConfig({ GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b' })).toBeNull();
    expect(googleOAuthConfig({ GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b', GOOGLE_TOKEN_KEY: KEY })).toEqual({ clientId: 'a', clientSecret: 'b', tokenKey: KEY });
    expect(googleMapsKey({})).toBeNull();
  });
});

describe('outcome messages', () => {
  it('says each outcome and ignores anything else', () => {
    expect(googleOutcomeMessage('connected')?.kind).toBe('success');
    expect(googleOutcomeMessage('declined')?.kind).toBe('error');
    expect(googleOutcomeMessage('<script>')).toBeNull();
    expect(googleOutcomeMessage(null)).toBeNull();
  });
});
