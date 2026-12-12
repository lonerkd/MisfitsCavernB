// Google's OAuth 2.0 endpoints for a web server app (authorization code + PKCE, offline access).
// Server only. Every call has a timeout and returns a plain result; no token is ever logged.

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

export interface AuthUrlInput {
  clientId: string;
  redirectUri: string;
  scopes: string[];
  state: string;
  challenge: string;
  /** The Google account to suggest, when the person already connected one. */
  loginHint?: string | null;
}

/** The address to send the person to. `include_granted_scopes` keeps what they granted before. */
export function authUrl(i: AuthUrlInput): string {
  const q = new URLSearchParams({
    client_id: i.clientId,
    redirect_uri: i.redirectUri,
    response_type: 'code',
    scope: i.scopes.join(' '),
    access_type: 'offline',
    include_granted_scopes: 'true',
    // Always show the consent screen, so Google returns a refresh token even on a second connection.
    prompt: 'consent',
    state: i.state,
    code_challenge: i.challenge,
    code_challenge_method: 'S256',
  });
  if (i.loginHint) q.set('login_hint', i.loginHint);
  return `${AUTH_URL}?${q.toString()}`;
}

export interface TokenSet {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  id_token?: string;
}

async function postForm(url: string, body: Record<string, string>): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(),
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });
  let json: Record<string, unknown> = {};
  try { json = (await res.json()) as Record<string, unknown>; } catch { /* Google always answers JSON; an empty body is a failure below */ }
  return { ok: res.ok, status: res.status, json };
}

export async function exchangeCode(cfg: { clientId: string; clientSecret: string }, code: string, verifier: string, redirectUri: string): Promise<TokenSet | null> {
  const r = await postForm(TOKEN_URL, {
    client_id: cfg.clientId, client_secret: cfg.clientSecret, code, code_verifier: verifier,
    grant_type: 'authorization_code', redirect_uri: redirectUri,
  });
  return r.ok && typeof r.json.access_token === 'string' ? (r.json as unknown as TokenSet) : null;
}

/** A fresh access token, or 'revoked' when Google no longer honours the refresh token (the person removed access). */
export async function refreshAccess(cfg: { clientId: string; clientSecret: string }, refreshToken: string): Promise<TokenSet | 'revoked' | null> {
  const r = await postForm(TOKEN_URL, {
    client_id: cfg.clientId, client_secret: cfg.clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token',
  });
  if (r.ok && typeof r.json.access_token === 'string') return r.json as unknown as TokenSet;
  if (r.json.error === 'invalid_grant') return 'revoked';
  return null;
}

/** Tells Google to drop the permission. Best effort: a token already revoked is fine. */
export async function revoke(token: string): Promise<void> {
  try { await postForm(REVOKE_URL, { token }); } catch { /* the rows are deleted either way */ }
}

export async function userEmail(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch(USERINFO_URL, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if (!res.ok) return null;
    const j = (await res.json()) as { email?: unknown; email_verified?: unknown };
    return typeof j.email === 'string' && j.email_verified !== false ? j.email : null;
  } catch {
    return null;
  }
}
