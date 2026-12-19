// Is Spotify actually set up on this site, and if not, what exactly is
// missing? The connect button used to stand there anyway and only confess
// on tap ("no client id"), with nothing a person could act on. Setup is a
// fact about the build: a real client id in NEXT_PUBLIC_SPOTIFY_CLIENT_ID
// (PKCE, so the id is public and there is no secret), the exact redirect
// URI registered in the Spotify app, and — while that app is in
// Development Mode — each listener added under User Management before
// Spotify will let them consent. Consent itself is the listener's tap on
// Spotify's page; nothing here can or should do it for them.

import { PRODUCTION_ORIGIN, SPOTIFY_CALLBACK_PATH } from './redirect';

/** The client id the build carries, or null when it carries none — the
 *  `.env.example` placeholder copied verbatim is not an id, and sending it
 *  to Spotify would land the person on Spotify's error page. */
export function spotifyClientId(raw: string | undefined): string | null {
  const id = raw?.trim();
  if (!id || /^your[-_]/i.test(id)) return null;
  return id;
}

/** The exact redirect URI to register in the Spotify app: the configured
 *  public origin (NEXT_PUBLIC_APP_URL, https only) or the deployed site. */
export function spotifyRedirectToRegister(configuredAppUrl?: string): string {
  let origin = PRODUCTION_ORIGIN;
  if (configuredAppUrl) {
    try {
      const u = new URL(configuredAppUrl);
      if (u.protocol === 'https:') origin = u.origin;
    } catch { /* a junk env value registers the deployed site, not junk */ }
  }
  return `${origin}${SPOTIFY_CALLBACK_PATH}`;
}

/** What is missing, in words the owner can act on without opening the docs. */
export function spotifySetupGuidance(configuredAppUrl?: string): string {
  return `Spotify isn’t set up for this site yet. Set NEXT_PUBLIC_SPOTIFY_CLIENT_ID to the public client id from developer.spotify.com/dashboard (PKCE — there is no secret to set), register ${spotifyRedirectToRegister(configuredAppUrl)} exactly as a Redirect URI in the Spotify app, and while the app is in Development Mode add each listener under its User Management. Then redeploy and connect — consent is your tap on Spotify’s page.`;
}
