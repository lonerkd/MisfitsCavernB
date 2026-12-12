/**
 * Where a person was headed when the sign-in gate stopped them, made safe to
 * navigate to: a same-origin absolute path — query included, because the
 * suite's deep links live in the query (/studio?tab=production&view=cast) —
 * never a protocol-relative or off-site address, and never back into /auth
 * itself, which would loop. Anything else falls back to the home page.
 *
 * One rule, shared by everyone who touches the destination: the auth page
 * (which reads ?redirect=), the OAuth callback (which recalls the cookie
 * below), and any future caller. The gates that *set* the parameter —
 * proxy.ts and the OS store's useOSGate — both save pathname + search, so
 * the whole address survives the round trip.
 */
export function safeRedirectTarget(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/auth')) return '/';
  // A browser drops tabs and newlines and reads a backslash as a slash, so '/\\evil.com' or '/\t/evil.com' would
  // leave the site: refuse both, then let the URL parser confirm the address stays on this origin.
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return '/';
  try {
    const base = 'https://cavern.invalid';
    return new URL(raw, base).origin === base ? raw : '/';
  } catch {
    return '/';
  }
}

/**
 * Carrying the destination across the OAuth provider hop. The provider
 * redirect address itself stays byte-identical to the one that has always
 * worked (`<origin>/auth/callback`) — whether Supabase's redirect allowlist
 * tolerates extra query parameters on it is an auth setting only the owner
 * can see, so the destination rides in a short-lived first-party cookie
 * instead: the sign-in page sets it, the callback reads it once and clears
 * it. Ten minutes is plenty for a provider round trip.
 */
export const AUTH_NEXT_COOKIE = 'mc-auth-next';

/** The `document.cookie` line that remembers the destination. */
export function authNextCookie(target: string, maxAgeSeconds = 600): string {
  return `${AUTH_NEXT_COOKIE}=${encodeURIComponent(target)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax`;
}

/** The `document.cookie` line that forgets it — the callback consumes it once. */
export function clearAuthNextCookie(): string {
  return `${AUTH_NEXT_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

/**
 * The destination remembered in a cookie string (`document.cookie`'s value),
 * validated like any redirect target. '/' when absent, malformed or unsafe.
 */
export function recalledAuthTarget(cookieString: string): string {
  const pair = cookieString
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${AUTH_NEXT_COOKIE}=`));
  if (!pair) return '/';
  try {
    return safeRedirectTarget(decodeURIComponent(pair.slice(AUTH_NEXT_COOKIE.length + 1)));
  } catch {
    return '/';
  }
}
