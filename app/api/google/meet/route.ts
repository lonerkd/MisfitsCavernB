import { NextRequest, NextResponse } from 'next/server';
import { googleFetch, withGoogle } from '@/lib/google/routeKit';

// Make a Meet meeting the person owns and return its link. Nothing else in their calendar is touched.
export async function POST(req: NextRequest) {
  return withGoogle(req, 'meet', async (token) => {
    const r = await googleFetch('https://meet.googleapis.com/v2/spaces', token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) return NextResponse.json({ error: 'Google couldn’t make a Meet link. Try again.' }, { status: 502 });
    const link = (await r.json() as { meetingUri?: string }).meetingUri;
    if (!link || !/^https:\/\/meet\.google\.com\//.test(link)) return NextResponse.json({ error: 'Google couldn’t make a Meet link. Try again.' }, { status: 502 });
    return NextResponse.json({ link });
  });
}
