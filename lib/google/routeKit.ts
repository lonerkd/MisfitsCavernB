// The shared front of every Google feature route: who is asking, whether Google is usable for this feature.
import { NextRequest, NextResponse } from 'next/server';
import { ACCESS_MESSAGE, accessFor, adminClient, session } from './server';
import type { GoogleFeature } from './scopes';

export async function withGoogle(req: NextRequest, feature: GoogleFeature, run: (token: string, email: string) => Promise<NextResponse>): Promise<NextResponse> {
  const s = await session(req);
  if (!s.userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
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
