import { NextRequest, NextResponse } from 'next/server';
import { googleMapsKey } from '@/lib/google/config';
import { PlacesError, placeQuery, searchPlaces } from '@/lib/google/places';
import { session } from '@/lib/google/server';

// Place search for the suite (Locations): signed-in people only, the site's own server key, a few results.
// Behind the `google` flag (lib/flags.ts routes), so production serves it to admins until it is switched on.
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const s = await session(req);
  if (!s.userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const key = googleMapsKey();
  if (!key) return s.finish(NextResponse.json({ error: 'Place search isn’t set up on this site yet.', configured: false }, { status: 503 }));
  const q = placeQuery(req.nextUrl.searchParams.get('q'));
  if (!q) return s.finish(NextResponse.json({ error: 'Type at least two characters.' }, { status: 400 }));
  try {
    const places = await searchPlaces(key, q);
    return s.finish(NextResponse.json({ places }, { headers: { 'Cache-Control': 'private, no-store' } }));
  } catch (e) {
    const msg = e instanceof PlacesError ? e.message : 'Place search failed. Try again.';
    return s.finish(NextResponse.json({ error: msg }, { status: 502 }));
  }
}
