import { NextRequest, NextResponse } from 'next/server';
import { aboutPlace, isCoordinatePair, type PlaceAbout } from '@/lib/places/about';
import { session } from '@/lib/google/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';

// Photos and details for a location from open data (lib/places/about.ts): signed-in people only, a day's cache per
// server keyed by the spot (about 10 m), and a per-caller limit so it cannot be used to hammer the open services.
export const dynamic = 'force-dynamic';

const cache = new Map<string, { at: number; about: PlaceAbout }>();
const DAY = 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const s = await session(req);
  if (!s.userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  if (!checkRateLimit(getClientIp(req), { maxRequests: 30, windowMs: 60_000, scope: 'place-about' }).allowed) {
    return s.finish(NextResponse.json({ error: 'Too many lookups just now. Try again in a minute.' }, { status: 429 }));
  }
  const lat = Number(req.nextUrl.searchParams.get('lat'));
  const lng = Number(req.nextUrl.searchParams.get('lng'));
  if (!isCoordinatePair(lat, lng) || req.nextUrl.searchParams.get('lat') === null || req.nextUrl.searchParams.get('lng') === null) {
    return s.finish(NextResponse.json({ error: 'A place needs coordinates first.' }, { status: 400 }));
  }
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const hit = cache.get(key);
  const headers = { 'Cache-Control': 'private, no-store' };
  if (hit && Date.now() - hit.at < DAY) return s.finish(NextResponse.json(hit.about, { headers }));
  const about = await aboutPlace(Number(lat.toFixed(5)), Number(lng.toFixed(5)), { geoapifyKey: process.env.GEOAPIFY_API_KEY?.trim() || null });
  cache.set(key, { at: Date.now(), about });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return s.finish(NextResponse.json(about, { headers }));
}
