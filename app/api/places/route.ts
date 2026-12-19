import { NextRequest, NextResponse } from 'next/server';
import { PlacesError, placeCache, placeProvider, placeQuery } from '@/lib/places/search';
import { session } from '@/lib/google/server';

// Place search for the suite (Locations): signed-in people only, OpenStreetMap data through the site's own provider
// (lib/places/search.ts). Results are cached per server for a day, so a repeated search costs nothing.
export const dynamic = 'force-dynamic';

const cache = placeCache();

export async function GET(req: NextRequest) {
  const s = await session(req);
  if (!s.userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const provider = placeProvider();
  if (!provider) return s.finish(NextResponse.json({ error: 'Place search isn’t set up on this site yet. Paste coordinates instead.' }, { status: 503 }));
  const q = placeQuery(req.nextUrl.searchParams.get('q'));
  if (!q) return s.finish(NextResponse.json({ error: 'Type at least two characters.' }, { status: 400 }));
  const headers = { 'Cache-Control': 'private, no-store' };
  const cached = cache.get(q);
  if (cached) return s.finish(NextResponse.json({ places: cached }, { headers }));
  try {
    const places = await provider.search(q);
    cache.set(q, places);
    return s.finish(NextResponse.json({ places }, { headers }));
  } catch (e) {
    const msg = e instanceof PlacesError ? e.message : 'Place search failed. Try again.';
    return s.finish(NextResponse.json({ error: msg }, { status: 502 }));
  }
}
