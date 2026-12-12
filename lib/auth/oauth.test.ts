// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const signInWithOAuth = vi.fn();
vi.mock('@/lib/supabase/client', () => ({ supabase: { auth: { signInWithOAuth: (a: unknown) => signInWithOAuth(a) } } }));

import { startOAuthSignIn } from './oauth';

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
