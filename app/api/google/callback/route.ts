import { NextRequest, NextResponse } from 'next/server';
import { GOOGLE_CALLBACK_PATH, GOOGLE_STATE_COOKIE, googleOAuthConfig } from '@/lib/google/config';
import { exchangeCode, userEmail } from '@/lib/google/oauth';
import { readState } from '@/lib/google/seal';
import { adminClient, saveConnection, session } from '@/lib/google/server';

// Where Google sends the person back. The code is exchanged only when the signed cookie from /connect matches the
// returned state AND the same suite account is still signed in, so a link from someone else cannot attach their
// Google account to this person's suite account. Always ends with a redirect back into the suite.
export const dynamic = 'force-dynamic';

function back(req: NextRequest, path: string, outcome: string) {
  const to = new URL(path, req.nextUrl.origin);
  to.searchParams.set('google', outcome);
  const res = NextResponse.redirect(to);
  res.cookies.set(GOOGLE_STATE_COOKIE, '', { path: GOOGLE_CALLBACK_PATH, maxAge: 0 });
  return res;
}

export async function GET(req: NextRequest) {
  const cfg = googleOAuthConfig();
  const admin = adminClient();
  if (!cfg || !admin) return back(req, '/settings', 'unavailable');
  const state = readState(req.cookies.get(GOOGLE_STATE_COOKIE)?.value, cfg.tokenKey);
  const q = req.nextUrl.searchParams;
  if (!state || q.get('state') !== state.nonce) return back(req, '/settings', 'expired');
  if (q.get('error')) return back(req, state.back, q.get('error') === 'access_denied' ? 'declined' : 'failed');
  const code = q.get('code');
  if (!code) return back(req, state.back, 'failed');
  const s = await session(req);
  const userId = s.userId;
  if (!userId || userId !== state.uid) return s.finish(back(req, '/settings', 'expired'));

  const tokens = await exchangeCode(cfg, code, state.verifier, `${req.nextUrl.origin}${GOOGLE_CALLBACK_PATH}`);
  if (!tokens) return s.finish(back(req, state.back, 'failed'));
  const email = await userEmail(tokens.access_token);
  if (!email) return s.finish(back(req, state.back, 'failed'));
  try {
    await saveConnection(admin, cfg, userId, email, tokens);
  } catch {
    return s.finish(back(req, state.back, 'failed'));
  }
  return s.finish(back(req, state.back, 'connected'));
}
