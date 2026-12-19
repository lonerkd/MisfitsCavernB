import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { referenceSearchQuerySchema } from '@/lib/validation';
import {
  archiveQuery, parseArchive, parseYoutube, youtubeSearchParams, VIDEO_KINDS,
  type VideoKind, type VideoSearchResponse,
} from '@/lib/references/videos';

// Moving-image reference search: clips, films and music videos for a scene.
// YouTube answers when the site sets YOUTUBE_API_KEY (server-only; the key
// never reaches the browser); otherwise the Internet Archive's open
// collections do, no key needed. The search words are the brief's derived
// terms; the privacy page says where they go.
const UA = 'MisfitsCavern/1.0 (reference search; https://misfits-cavern-b.vercel.app)';
const empty = (kind: VideoKind, unavailable = false): VideoSearchResponse =>
  ({ results: [], kind, provider: null, ...(unavailable ? { unavailable: true } : {}) });

export async function GET(req: NextRequest) {
  const limit = checkRateLimit(getClientIp(req), { maxRequests: 30, windowMs: 60_000, scope: 'videos' });
  const { searchParams } = new URL(req.url);
  const kind = VIDEO_KINDS.find((k) => k === searchParams.get('kind')) ?? 'clips';
  if (!limit.allowed) return NextResponse.json(empty(kind, true), { status: 429, headers: { 'X-RateLimit-Reset': limit.resetAt.toString() } });

  const parsed = referenceSearchQuerySchema.safeParse({ q: searchParams.get('q') ?? undefined });
  if (!parsed.success) return NextResponse.json(empty(kind), { status: 400 });
  const q = parsed.data.q;
  if (!q) return NextResponse.json(empty(kind));

  const youtubeKey = process.env.YOUTUBE_API_KEY;
  try {
    if (youtubeKey) {
      const params = new URLSearchParams({ ...youtubeSearchParams(kind, q), key: youtubeKey });
      const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
        headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000), next: { revalidate: 3600 },
      });
      if (res.ok) {
        const results = parseYoutube(await res.json());
        if (results.length) return NextResponse.json({ results, kind, provider: 'youtube' } satisfies VideoSearchResponse);
      }
      // A refused or empty YouTube answer falls through to the Archive rather
      // than showing nothing: the key's quota is not the writer's problem.
    }
    const params = new URLSearchParams({
      q: archiveQuery(kind, q), rows: '18', page: '1', output: 'json',
    });
    for (const field of ['identifier', 'title', 'creator', 'year']) params.append('fl[]', field);
    params.append('sort[]', 'downloads desc');
    const res = await fetch(`https://archive.org/advancedsearch.php?${params}`, {
      headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000), next: { revalidate: 3600 },
    });
    if (!res.ok) return NextResponse.json(empty(kind, true));
    return NextResponse.json({ results: parseArchive(await res.json()), kind, provider: 'archive' } satisfies VideoSearchResponse);
  } catch {
    return NextResponse.json(empty(kind, true));
  }
}
