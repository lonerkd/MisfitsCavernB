// Whether Google is set up on this deployment. Nothing Google shows until the owner has added the keys
// (docs: .cavern-intelligence/plans/2026-12-12-google-in-the-cavern.md, "What only the owner can do").
// Server only: reads secrets.

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  /** Seals tokens at rest and signs the sign-in cookie. */
  tokenKey: string;
}

/** The account-connection half: an OAuth client and the sealing key. Null until all three are set. */
export function googleOAuthConfig(env: Record<string, string | undefined> = process.env): GoogleOAuthConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const tokenKey = env.GOOGLE_TOKEN_KEY?.trim();
  if (!clientId || !clientSecret || !tokenKey || tokenKey.length < 16) return null;
  return { clientId, clientSecret, tokenKey };
}

/** The Maps half: one server-side key for Places. It never reaches a browser. Null until set. */
export function googleMapsKey(env: Record<string, string | undefined> = process.env): string | null {
  return env.GOOGLE_MAPS_API_KEY?.trim() || null;
}

/** Where Google sends a person back to: always this site's own callback, from the request's own origin. */
export const GOOGLE_CALLBACK_PATH = '/api/google/callback';
export const GOOGLE_STATE_COOKIE = 'cavern_google_signin';
