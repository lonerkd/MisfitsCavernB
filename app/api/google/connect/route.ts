import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { GOOGLE_CALLBACK_PATH, GOOGLE_STATE_COOKIE, googleOAuthConfig } from '@/lib/google/config';
import { authUrl } from '@/lib/google/oauth';
import { scopesFor, GOOGLE_FEATURES, type GoogleFeature } from '@/lib/google/scopes';
import { pkce, randomNonce, safeBack, signState } from '@/lib/google/seal';
import { adminClient, readAccount, session } from '@/lib/google/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { parseJsonBody } from '@/lib/validation';

// Starts connecting (or widening) the signed-in person's Google account: answers with Google's consent address and
// sets a short-lived signed cookie carrying who asked, the PKCE verifier and where to come back to.
const body = z.object({
  features: z.array(z.enum(GOOGLE_FEATURES as [GoogleFeature, ...GoogleFeature[]])).max(GOOGLE_FEATURES.length).default([]),
  back: z.string().max(500).optional(),
});

const TEN_MINUTES = 10 * 60 * 1000;

export async function POST(req: NextRequest) {
  const cfg = googleOAuthConfig();
  if (!cfg) return NextResponse.json({ error: 'Google is not set up on this site yet.' }, { status: 503 });
  const rate = checkRateLimit(getClientIp(req), { maxRequests: 10, windowMs: 60_000, scope: 'google-connect' });
  if (!rate.allowed) return NextResponse.json({ error: 'Too many tries. Wait a minute.' }, { status: 429 });
  const s = await session(req);
  const userId = s.userId;
  if (!userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const parsed = await parseJsonBody(req, body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const admin = adminClient();
  const existing = admin ? await readAccount(admin, userId).catch(() => null) : null;
  // Keep every feature already granted, and add the asked-for ones.
  const features = [...new Set([...(existing?.features ?? []), ...parsed.data.features])];
  const { verifier, challenge } = pkce();
  const nonce = randomNonce();
  const back = safeBack(parsed.data.back);
  const redirectUri = `${req.nextUrl.origin}${GOOGLE_CALLBACK_PATH}`;
  const url = authUrl({ clientId: cfg.clientId, redirectUri, scopes: scopesFor(features), state: nonce, challenge, loginHint: existing?.email });

  const res = NextResponse.json({ url });
  res.cookies.set(GOOGLE_STATE_COOKIE, signState({ uid: userId, verifier, nonce, back, exp: Date.now() + TEN_MINUTES }, cfg.tokenKey), {
    httpOnly: true, secure: req.nextUrl.protocol === 'https:', sameSite: 'lax', path: GOOGLE_CALLBACK_PATH, maxAge: TEN_MINUTES / 1000,
  });
  return s.finish(res);
}
