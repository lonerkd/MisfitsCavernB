// The server side of a person's Google connection: who is asking (their suite session, from the request's cookies),
// and their stored tokens (service role only; google_tokens has no policy, so no browser can read it).
// Server only. Used by app/api/google/* and the Google feature routes.
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { NextRequest, NextResponse } from 'next/server';
import type { Database } from '@/lib/supabase/database.types';
import { googleOAuthConfig, type GoogleOAuthConfig } from './config';
import { refreshAccess, revoke, type TokenSet } from './oauth';
import { FEATURE_SCOPES, featuresIn, parseGrantedScopes, type GoogleFeature } from './scopes';
import { seal, unseal } from './seal';

type Admin = SupabaseClient<Database>;

export interface Session {
  userId: string | null;
  /** Carries any session cookies the auth check refreshed onto the response, so the person stays signed in. */
  finish<T extends NextResponse>(res: T): T;
}

/**
 * The signed-in suite account behind this request (from its session cookie; never from a body). If Supabase had to
 * refresh the session to answer, the new cookies must reach the browser, or the old refresh token is spent and the
 * person is signed out: pass every response through `finish`.
 */
export async function session(req: NextRequest): Promise<Session> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const pending: { name: string; value: string; options: CookieOptions }[] = [];
  const finish = <T extends NextResponse>(res: T): T => { pending.forEach(({ name, value, options }) => res.cookies.set(name, value, options)); return res; };
  if (!url || !anon) return { userId: null, finish };
  const supabase = createServerClient<Database>(url, anon, {
    cookies: { getAll: () => req.cookies.getAll(), setAll: (list) => { pending.push(...list); } },
  });
  const { data } = await supabase.auth.getUser();
  return { userId: data.user?.id ?? null, finish };
}

export function adminClient(): Admin | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export interface GoogleAccount { email: string; scopes: string[]; features: GoogleFeature[] }

export async function readAccount(admin: Admin, userId: string): Promise<GoogleAccount | null> {
  const { data, error } = await admin.from('google_accounts').select('google_email, scopes').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Could not read the Google connection');
  return data ? { email: data.google_email, scopes: data.scopes, features: featuresIn(data.scopes) } : null;
}

const expiry = (t: TokenSet) => new Date(Date.now() + Math.max(0, (t.expires_in ?? 0) - 60) * 1000).toISOString();

/**
 * Store a new or widened connection. Google may leave the refresh token out on a re-consent: keep the one already
 * stored then. Granted scopes are merged with what was granted before (include_granted_scopes returns the union anyway).
 */
export async function saveConnection(admin: Admin, cfg: GoogleOAuthConfig, userId: string, email: string, tokens: TokenSet): Promise<void> {
  const before = await readAccount(admin, userId);
  const scopes = [...new Set([...(before && before.email === email ? before.scopes : []), ...parseGrantedScopes(tokens.scope)])].slice(0, 20);
  const now = new Date().toISOString();
  let refreshSealed: string | null = tokens.refresh_token ? seal(tokens.refresh_token, cfg.tokenKey) : null;
  if (!refreshSealed && before && before.email === email) {
    const { data } = await admin.from('google_tokens').select('refresh_token').eq('user_id', userId).maybeSingle();
    refreshSealed = data?.refresh_token ?? null;
  }
  if (!refreshSealed) throw new Error('Google did not grant offline access. Try connecting again.');
  const acc = await admin.from('google_accounts').upsert({ user_id: userId, google_email: email, scopes, updated_at: now, ...(before ? {} : { connected_at: now }) });
  if (acc.error) throw new Error('Could not save the Google connection');
  const tok = await admin.from('google_tokens').upsert({
    user_id: userId, refresh_token: refreshSealed, access_token: seal(tokens.access_token, cfg.tokenKey), access_expires_at: expiry(tokens), updated_at: now,
  });
  if (tok.error) throw new Error('Could not save the Google connection');
}

export type AccessResult =
  | { ok: true; token: string; email: string }
  | { ok: false; reason: 'not-configured' | 'not-connected' | 'needs-permission' | 'revoked' | 'failed' };

/** A usable access token for one feature, refreshed when it has run out. */
export async function accessFor(admin: Admin, userId: string, feature: GoogleFeature | null): Promise<AccessResult> {
  const cfg = googleOAuthConfig();
  if (!cfg) return { ok: false, reason: 'not-configured' };
  const account = await readAccount(admin, userId);
  if (!account) return { ok: false, reason: 'not-connected' };
  if (feature && !FEATURE_SCOPES[feature].every((s) => account.scopes.includes(s))) return { ok: false, reason: 'needs-permission' };
  const { data: row } = await admin.from('google_tokens').select('refresh_token, access_token, access_expires_at').eq('user_id', userId).maybeSingle();
  if (!row) return { ok: false, reason: 'not-connected' };
  const cached = row.access_token && row.access_expires_at && Date.parse(row.access_expires_at) > Date.now() ? unseal(row.access_token, cfg.tokenKey) : null;
  if (cached) return { ok: true, token: cached, email: account.email };
  const refresh = unseal(row.refresh_token, cfg.tokenKey);
  if (!refresh) return { ok: false, reason: 'revoked' };
  const fresh = await refreshAccess(cfg, refresh);
  if (fresh === 'revoked') {
    await forget(admin, userId);
    return { ok: false, reason: 'revoked' };
  }
  if (!fresh) return { ok: false, reason: 'failed' };
  await admin.from('google_tokens').update({ access_token: seal(fresh.access_token, cfg.tokenKey), access_expires_at: expiry(fresh), updated_at: new Date().toISOString() }).eq('user_id', userId);
  return { ok: true, token: fresh.access_token, email: account.email };
}

async function forget(admin: Admin, userId: string): Promise<void> {
  await admin.from('google_tokens').delete().eq('user_id', userId);
  await admin.from('google_accounts').delete().eq('user_id', userId);
}

/** Revoke the permission at Google, then delete both rows. The rows go even if Google cannot be reached. */
export async function disconnect(admin: Admin, userId: string): Promise<void> {
  const cfg = googleOAuthConfig();
  if (cfg) {
    const { data } = await admin.from('google_tokens').select('refresh_token').eq('user_id', userId).maybeSingle();
    const refresh = data ? unseal(data.refresh_token, cfg.tokenKey) : null;
    if (refresh) await revoke(refresh);
  }
  const t = await admin.from('google_tokens').delete().eq('user_id', userId);
  const a = await admin.from('google_accounts').delete().eq('user_id', userId);
  if (t.error || a.error) throw new Error('Could not disconnect Google');
}

/** What a feature route answers when it cannot use Google, in words a person can act on. */
export const ACCESS_MESSAGE: Record<Exclude<AccessResult, { ok: true }>['reason'], { status: number; error: string }> = {
  'not-configured': { status: 503, error: 'Google is not set up on this site yet.' },
  'not-connected': { status: 409, error: 'Connect your Google account first.' },
  'needs-permission': { status: 409, error: 'Google needs your permission for this first.' },
  revoked: { status: 409, error: 'Google access was removed. Connect your Google account again.' },
  failed: { status: 502, error: 'Google didn’t answer. Try again in a moment.' },
};
