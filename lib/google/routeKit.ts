// The shared front of every Google feature route: who is asking, whether Google is usable for this feature.
import { NextRequest, NextResponse } from 'next/server';
import { ACCESS_MESSAGE, accessFor, adminClient, session } from './server';
import type { GoogleFeature } from './scopes';
import { checkRateLimit } from '@/lib/util/api-rate-limit';

/** Per person, per feature, per minute: these act on the person's own Google account. */
const PER_MINUTE: Partial<Record<GoogleFeature, number>> = { meet: 10 };

export async function withGoogle(req: NextRequest, feature: GoogleFeature, run: (token: string, email: string) => Promise<NextResponse>): Promise<NextResponse> {
  const s = await session(req);
  if (!s.userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  if (!checkRateLimit(s.userId, { maxRequests: PER_MINUTE[feature] ?? 60, windowMs: 60_000, scope: `google-${feature}` }).allowed) {
    return s.finish(NextResponse.json({ error: 'Too many requests just now. Try again in a minute.' }, { status: 429 }));
  }
  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: ACCESS_MESSAGE['not-configured'].error }, { status: 503 });
  try {
    const a = await accessFor(admin, s.userId, feature);
    if (!a.ok) { const m = ACCESS_MESSAGE[a.reason]; return s.finish(NextResponse.json({ error: m.error, reason: a.reason }, { status: m.status })); }
    return s.finish(await run(a.token, a.email));
  } catch {
    return NextResponse.json({ error: ACCESS_MESSAGE.failed.error }, { status: 502 });
  }
}

export const googleFetch = (url: string, token: string, init: RequestInit = {}) =>
  fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });

/** Make a Meet meeting the person owns; its https link, or null when Google said no. */
export async function createMeetLink(token: string): Promise<string | null> {
  const r = await googleFetch('https://meet.googleapis.com/v2/spaces', token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) return null;
  const link = (await r.json() as { meetingUri?: string }).meetingUri;
  return link && /^https:\/\/meet\.google\.com\//.test(link) ? link : null;
}
