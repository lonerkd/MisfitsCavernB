import type { Provider } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';
import { authNextCookie } from '@/lib/auth/redirect';

/** The sign-in providers the sign-in page offers, and the name a person reads. */
export const OAUTH_PROVIDERS = { discord: 'Discord', google: 'Google' } as const satisfies Partial<Record<Provider, string>>;
export type OAuthProvider = keyof typeof OAUTH_PROVIDERS;

/**
 * Starts a provider sign-in. The destination rides across the provider hop in a
 * cookie the callback recalls, so the redirect address itself stays the bare
 * /auth/callback every provider is registered with.
 * Returns the message to show when it could not start, or null.
 */
export async function startOAuthSignIn(provider: OAuthProvider, redirectTo: string): Promise<string | null> {
  if (redirectTo !== '/') document.cookie = authNextCookie(redirectTo);
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      // Google asks which account each time, so a shared computer never signs
      // the next person in as the last one.
      ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
    },
  });
  return error ? (error.message || `Could not start ${OAUTH_PROVIDERS[provider]} sign-in.`) : null;
}
