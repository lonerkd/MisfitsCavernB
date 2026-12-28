import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { referenceSearchQuerySchema } from '@/lib/validation';
import { appleSearchUrl, dedupeTracks, deezerSearchUrl, rankCatalogue, readApple, readDeezer, type CatalogueResponse } from '@/lib/music/catalogue';

// Song search for people without a Spotify connection (lib/music/catalogue).
// Apple's search answers first; when it refuses or finds nothing, Deezer's
// does. Only these two fixed hosts are ever fetched. The search words are the
// person's own or a scene's derived mood words; the privacy page names both.
const UA = 'MisfitsCavern/1.0 (song search)';

async function getJson(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(7000), next: { revalidate: 3600 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const limit = checkRateLimit(getClientIp(req), { maxRequests: 30, windowMs: 60_000, scope: 'music' });
  if (!limit.allowed) {
    return NextResponse.json({ tracks: [], source: null, unavailable: true } satisfies CatalogueResponse, { status: 429, headers: { 'X-RateLimit-Reset': limit.resetAt.toString() } });
  }
  const parsed = referenceSearchQuerySchema.safeParse({ q: new URL(req.url).searchParams.get('q') ?? undefined });
  if (!parsed.success) return NextResponse.json({ tracks: [], source: null } satisfies CatalogueResponse, { status: 400 });
  const q = parsed.data.q;
  if (!q) return NextResponse.json({ tracks: [], source: null } satisfies CatalogueResponse);

  const apple = await getJson(appleSearchUrl(q));
  const fromApple = apple ? rankCatalogue(dedupeTracks(readApple(apple))) : [];
  if (fromApple.length) return NextResponse.json({ tracks: fromApple, source: 'apple' } satisfies CatalogueResponse);

  const deezer = await getJson(deezerSearchUrl(q));
  const fromDeezer = deezer ? rankCatalogue(dedupeTracks(readDeezer(deezer))) : [];
  if (fromDeezer.length || deezer || apple) return NextResponse.json({ tracks: fromDeezer, source: fromDeezer.length ? 'deezer' : null } satisfies CatalogueResponse);
  return NextResponse.json({ tracks: [], source: null, unavailable: true } satisfies CatalogueResponse);
}
