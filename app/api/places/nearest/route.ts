import { NextRequest, NextResponse } from 'next/server';
import { NearestError, nearestHelp, type NearPlace } from '@/lib/places/nearest';
import { isCoordinatePair } from '@/lib/places/about';
import { session } from '@/lib/google/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';

// The nearest hospital and police to a shoot's location, for the call sheet's Emergency section (lib/places/nearest.ts):
// signed-in people only, a per-caller limit, and a week's cache per spot (hospitals rarely move; the limit and the
// cache are in-memory per instance), so the public map service is asked as little as possible.
export const dynamic = 'force-dynamic';

type Answer = { hospital: NearPlace | null; police: NearPlace | null };
const cache = new Map<string, { at: number; answer: Answer }>();
const WEEK = 7 * 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const s = await session(req);
  if (!s.userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  if (!checkRateLimit(getClientIp(req), { maxRequests: 10, windowMs: 60_000, scope: 'place-nearest' }).allowed) {
    return s.finish(NextResponse.json({ error: 'Too many lookups just now. Try again in a minute.' }, { status: 429 }));
  }
  const rawLat = req.nextUrl.searchParams.get('lat');
  const rawLng = req.nextUrl.searchParams.get('lng');
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (rawLat === null || rawLng === null || !isCoordinatePair(lat, lng)) {
    return s.finish(NextResponse.json({ error: 'The location needs a pin first.' }, { status: 400 }));
  }
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const headers = { 'Cache-Control': 'private, no-store' };
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < WEEK) return s.finish(NextResponse.json(hit.answer, { headers }));
  try {
    const answer = await nearestHelp(Number(lat.toFixed(5)), Number(lng.toFixed(5)));
    cache.set(key, { at: Date.now(), answer });
    if (cache.size > 300) cache.delete(cache.keys().next().value as string);
    return s.finish(NextResponse.json(answer, { headers }));
  } catch (e) {
    return s.finish(NextResponse.json({ error: e instanceof NearestError ? e.message : 'Lookup failed. Try again.' }, { status: 502 }));
  }
}
