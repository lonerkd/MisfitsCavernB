import { NextRequest, NextResponse } from 'next/server';
import { googleMapsKey, googleOAuthConfig } from '@/lib/google/config';
import { adminClient, readAccount, session } from '@/lib/google/server';

// What Settings and the Google features need to draw themselves: whether this site has Google set up, and which
// Google account the signed-in person connected and what it may do. Never a token.
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const configured = !!googleOAuthConfig();
  const maps = !!googleMapsKey();
  const s = await session(req);
  if (!s.userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!configured || !admin) return s.finish(NextResponse.json({ configured: false, maps, account: null }));
  try {
    const account = await readAccount(admin, s.userId);
    return s.finish(NextResponse.json({ configured, maps, account: account ? { email: account.email, features: account.features } : null }));
  } catch {
    return s.finish(NextResponse.json({ error: 'Could not read the Google connection.' }, { status: 500 }));
  }
}
