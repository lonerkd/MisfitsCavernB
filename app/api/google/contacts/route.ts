import { NextRequest, NextResponse } from 'next/server';
import { mapContacts } from '@/lib/google/contacts';
import { googleFetch, withGoogle } from '@/lib/google/routeKit';

export const dynamic = 'force-dynamic';

// Search the signed-in person's own Google contacts (read only). Returns names, first email and phone, nothing else.
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ contacts: [] });
  return withGoogle(req, 'contacts', async (token) => {
    const url = `https://people.googleapis.com/v1/people:searchContacts?query=${encodeURIComponent(q)}&pageSize=8&readMask=names,emailAddresses,phoneNumbers`;
    const r = await googleFetch(url, token);
    if (!r.ok) return NextResponse.json({ error: 'Google didn’t answer. Try again in a moment.' }, { status: 502 });
    return NextResponse.json({ contacts: mapContacts(await r.json()) });
  });
}
