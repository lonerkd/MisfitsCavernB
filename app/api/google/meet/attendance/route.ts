import { NextRequest, NextResponse } from 'next/server';
import { googleFetch, withGoogle } from '@/lib/google/routeKit';
import { isMeetCode, readParticipants, readRecords, type MeetCall } from '@/lib/google/meet';

// Who joined a Meet the person made: its conference records (the latest three) and each one's participants. Google answers only
// for meetings this app made with the person's own account, so nobody can read another person's calls through it.
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  if (!isMeetCode(code)) return NextResponse.json({ error: 'That isn’t a Meet link.' }, { status: 400 });
  return withGoogle(req, 'meet', async (token) => {
    const filter = encodeURIComponent(`space.meeting_code = "${code}"`);
    const r = await googleFetch(`https://meet.googleapis.com/v2/conferenceRecords?filter=${filter}&pageSize=10`, token);
    if (!r.ok) return NextResponse.json({ error: 'Google couldn’t say who joined. Try again.' }, { status: 502 });
    const records = readRecords(await r.json()).slice(0, 3);
    const calls: MeetCall[] = [];
    for (const rec of records) {
      const p = await googleFetch(`https://meet.googleapis.com/v2/${rec.name}/participants?pageSize=100`, token);
      if (!p.ok) return NextResponse.json({ error: 'Google couldn’t say who joined. Try again.' }, { status: 502 });
      calls.push({ start: rec.start, end: rec.end, people: readParticipants(await p.json()) });
    }
    return NextResponse.json({ calls });
  });
}
