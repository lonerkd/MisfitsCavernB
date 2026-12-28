import { NextRequest, NextResponse } from 'next/server';
import { createMeetLink, withGoogle } from '@/lib/google/routeKit';

// Make a Meet meeting the person owns and return its link. Nothing else in their calendar is touched.
export async function POST(req: NextRequest) {
  return withGoogle(req, 'meet', async (token) => {
    const link = await createMeetLink(token);
    if (!link) return NextResponse.json({ error: 'Google couldn’t make a Meet link. Try again.' }, { status: 502 });
    return NextResponse.json({ link });
  });
}
