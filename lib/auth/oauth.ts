import type { Provider } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';
import { authNextCookie } from '@/lib/auth/redirect';

/**
 * Every sign-in provider the suite knows, and the name a person reads. Which of
 * them a deployment offers is the project's own Auth settings
 * (lib/auth/providers.ts): a provider appears once it is switched on there.
 */
export const OAUTH_PROVIDERS = { google: 'Google', github: 'GitHub', discord: 'Discord', spotify: 'Spotify' } as const satisfies Partial<Record<Provider, string>>;
export type OAuthProvider = keyof typeof OAUTH_PROVIDERS;

export const isOAuthProvider = (v: unknown): v is OAuthProvider =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(OAUTH_PROVIDERS, v);

/**
 * What each provider is asked for: only who the person is. The Spotify sign-in
 * is a sign-in only; playing music is the separate Spotify connection in
 * Sound, which asks for playback itself (lib/spotify/auth.ts).
 */
function providerOptions(provider: OAuthProvider): { scopes?: string; queryParams?: Record<string, string> } {
  // Google asks which account each time, so a shared computer never signs
  // the next person in as the last one.
  if (provider === 'google') return { queryParams: { prompt: 'select_account' } };
  if (provider === 'spotify') return { scopes: 'user-read-email' };
  return {};
}

const callbackUrl = () => `${window.location.origin}/auth/callback`;

/** Which provider the tab just left for, so the callback can name it in an error. */
export const AUTH_PROVIDER_KEY = 'mc-auth-provider';
/** Set when the hop is a connect from Settings, not a sign-in: the callback then checks the provider was really added. */
export const AUTH_LINKING_KEY = 'mc-auth-linking';
function rememberProvider(provider: OAuthProvider, linking = false) {
  try {
    window.sessionStorage.setItem(AUTH_PROVIDER_KEY, provider);
    if (linking) window.sessionStorage.setItem(AUTH_LINKING_KEY, '1'); else window.sessionStorage.removeItem(AUTH_LINKING_KEY);
  } catch { /* storage off: the error just won't name it */ }
}

/**
 * Starts a provider sign-in. The destination rides across the provider hop in a
 * cookie the callback recalls, so the redirect address itself stays the bare
 * /auth/callback every provider is registered with.
 * Returns the message to show when it could not start, or null.
 */
export async function startOAuthSignIn(provider: OAuthProvider, redirectTo: string): Promise<string | null> {
  if (redirectTo !== '/') document.cookie = authNextCookie(redirectTo);
  rememberProvider(provider);
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: callbackUrl(), ...providerOptions(provider) },
  });
  return error ? (error.message || `Could not start ${OAUTH_PROVIDERS[provider]} sign-in.`) : null;
}

/**
 * Adds a provider to the signed-in account (Settings › Sign-in methods). The
 * provider hop comes back through the same callback, which returns to
 * `returnTo`. Returns the message to show when it could not start, or null.
 */
export async function startLinkProvider(provider: OAuthProvider, returnTo: string): Promise<string | null> {
  document.cookie = authNextCookie(returnTo);
  rememberProvider(provider, true);
  const { error } = await supabase.auth.linkIdentity({
    provider,
    options: { redirectTo: callbackUrl(), ...providerOptions(provider) },
  });
  if (!error) return null;
  return oauthErrorMessage(error.message, provider) ?? `Could not connect ${OAUTH_PROVIDERS[provider]}.`;
}

/**
 * A provider's or Supabase's terse error, said plainly. Null when there is
 * nothing to say (an empty value). Known causes get their own words; anything
 * else is shown as it came, trimmed, so a new cause is still visible.
 */
export function oauthErrorMessage(raw: string | null | undefined, provider?: OAuthProvider | null): string | null {
  const text = (raw ?? '').replace(/\+/g, ' ').trim();
  if (!text) return null;
  const name = provider ? OAUTH_PROVIDERS[provider] : 'The provider';
  if (/access[_ ]denied|user denied|denied the request|cancel/i.test(text)) return `The ${provider ? OAUTH_PROVIDERS[provider] + ' ' : ''}sign-in was cancelled.`;
  if (/manual linking is disabled/i.test(text)) return 'Connecting another sign-in to an account isn’t switched on for the Cavern yet.';
  if (/identity.*(already|exists)|already linked/i.test(text)) return `That ${name} account already belongs to another Cavern account. Sign in with it there, or use another ${name} account.`;
  if (/provider is not enabled|unsupported provider/i.test(text)) return `${name} sign-in isn’t switched on for the Cavern yet.`;
  if (/email.*(not|un)verified|unverified email/i.test(text)) return `${name} hasn’t confirmed that account’s email address. Confirm it with ${name}, then try again.`;
  if (/(error getting user email|email.*(missing|not provided|required))/i.test(text)) return `${name} didn’t share an email address, and the Cavern needs one. Make an email visible to apps in your ${name} settings, then try again.`;
  if (/signups? not allowed|signup.*disabled/i.test(text)) return 'New accounts are closed right now.';
  if (/code verifier|flow state|invalid.*(code|grant)|expired/i.test(text)) return 'That sign-in link was already used or ran out. Try signing in again.';
  return text.length > 240 ? `${text.slice(0, 240)}…` : text;
}

/** The error a provider sent back to the callback, in its query or its fragment. */
export function callbackError(href: string): string | null {
  let url: URL;
  try { url = new URL(href); } catch { return null; }
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  for (const params of [url.searchParams, hash]) {
    const description = params.get('error_description');
    const code = params.get('error_code') || params.get('error');
    if (description || code) return description || code;
  }
  return null;
}
