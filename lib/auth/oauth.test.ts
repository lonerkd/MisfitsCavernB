// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const signInWithOAuth = vi.fn();
const linkIdentity = vi.fn();
vi.mock('@/lib/supabase/client', () => ({ supabase: { auth: { signInWithOAuth: (a: unknown) => signInWithOAuth(a), linkIdentity: (a: unknown) => linkIdentity(a) } } }));

import { callbackError, oauthErrorMessage, startLinkProvider, startOAuthSignIn } from './oauth';

describe('startOAuthSignIn', () => {
  beforeEach(() => {
    signInWithOAuth.mockReset().mockResolvedValue({ error: null });
    document.cookie.split(';').forEach(c => { document.cookie = `${c.split('=')[0].trim()}=; max-age=0; path=/`; });
  });

  it('sends Google back to the bare callback and asks which account', async () => {
    expect(await startOAuthSignIn('google', '/')).toBeNull();
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: 'select_account' } },
    });
  });

  it('leaves Discord without the account chooser', async () => {
    await startOAuthSignIn('discord', '/');
    expect(signInWithOAuth.mock.calls[0][0].options).not.toHaveProperty('queryParams');
  });

  it('remembers where the person was headed in a cookie, not in the redirect', async () => {
    await startOAuthSignIn('google', '/studio');
    expect(document.cookie).toContain('studio');
    expect(signInWithOAuth.mock.calls[0][0].options.redirectTo).toBe(`${window.location.origin}/auth/callback`);
  });

  it('returns a message a person can read when it cannot start', async () => {
    signInWithOAuth.mockResolvedValue({ error: { message: '' } });
    expect(await startOAuthSignIn('google', '/')).toBe('Could not start Google sign-in.');
  });
});

describe('the other providers', () => {
  beforeEach(() => { signInWithOAuth.mockReset().mockResolvedValue({ error: null }); linkIdentity.mockReset().mockResolvedValue({ error: null }); });

  it('asks Spotify only for who the person is (playback is the separate connection)', async () => {
    await startOAuthSignIn('spotify', '/');
    expect(signInWithOAuth.mock.calls[0][0].options.scopes).toBe('user-read-email');
  });

  it('remembers the provider, so the callback can name it', async () => {
    await startOAuthSignIn('github', '/');
    expect(window.sessionStorage.getItem('mc-auth-provider')).toBe('github');
  });

  it('connects a provider to the signed-in account and returns to where it started', async () => {
    expect(await startLinkProvider('discord', '/settings#settings-sign-in-methods')).toBeNull();
    expect(linkIdentity.mock.calls[0][0]).toEqual({ provider: 'discord', options: { redirectTo: `${window.location.origin}/auth/callback` } });
    expect(decodeURIComponent(document.cookie)).toContain('/settings#settings-sign-in-methods');
  });

  it('says plainly when connecting is switched off', async () => {
    linkIdentity.mockResolvedValue({ error: { message: 'Manual linking is disabled' } });
    expect(await startLinkProvider('github', '/settings')).toMatch(/isn.t switched on/);
  });
});

describe('oauthErrorMessage', () => {
  it('names the known causes', () => {
    expect(oauthErrorMessage('access_denied', 'google')).toBe('The Google sign-in was cancelled.');
    expect(oauthErrorMessage('The user denied the request', 'discord')).toBe('The Discord sign-in was cancelled.');
    expect(oauthErrorMessage('Identity is already linked to another user', 'github')).toMatch(/already belongs to another Cavern account/);
    expect(oauthErrorMessage('Unsupported provider: provider is not enabled', 'spotify')).toBe('Spotify sign-in isn’t switched on for the Cavern yet.');
    expect(oauthErrorMessage('Error getting user email from external provider', 'github')).toMatch(/didn’t share an email/);
    expect(oauthErrorMessage('invalid request: both auth code and code verifier should be non-empty')).toMatch(/already used or ran out/);
  });
  it('shows anything else as it came, and nothing for nothing', () => {
    expect(oauthErrorMessage('Something+new+happened')).toBe('Something new happened');
    expect(oauthErrorMessage('')).toBeNull();
  });
});

describe('callbackError', () => {
  it('reads the error from the query or the fragment', () => {
    expect(callbackError('https://x.test/auth/callback?error=access_denied&error_description=The+user+denied')).toBe('The user denied');
    expect(callbackError('https://x.test/auth/callback#error=server_error&error_code=identity_already_exists')).toBe('identity_already_exists');
    expect(callbackError('https://x.test/auth/callback?code=abc')).toBeNull();
  });
});
