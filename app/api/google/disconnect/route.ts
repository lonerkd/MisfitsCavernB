import { NextRequest, NextResponse } from 'next/server';
import { adminClient, disconnect, session } from '@/lib/google/server';

// Disconnect: revokes the permission at Google, then deletes the stored account and tokens.
export async function POST(req: NextRequest) {
  const s = await session(req);
  const userId = s.userId;
  if (!userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: 'Google is not set up on this site yet.' }, { status: 503 });
  try {
    await disconnect(admin, userId);
    return s.finish(NextResponse.json({ ok: true }));
  } catch {
    return NextResponse.json({ error: 'Could not disconnect Google. Try again.' }, { status: 500 });
  }
}
