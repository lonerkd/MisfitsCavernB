import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { referenceSearchQuerySchema } from '@/lib/validation';
import {
  archiveQuery, looser, parseArchive, parseYoutube, readCursor, youtubeSearchParams, VIDEO_KINDS,
  type VideoKind, type VideoResult, type VideoSearchResponse,
} from '@/lib/references/videos';
import { rankReferences } from '@/lib/references/look-search';

// Moving-image reference search: clips, films and music videos for a scene.
// YouTube answers when the site sets YOUTUBE_API_KEY (server-only; the key
// never reaches the browser); otherwise the Internet Archive's open
// collections do, no key needed. The search words are the brief's derived
// terms; the privacy page says where they go. The per-IP limit below is
// in-memory per instance (lib/util/api-rate-limit), so the effective cap is
// per instance, not global.
const UA = 'MisfitsCavern/1.0 (reference search; https://misfitscavern.com)';
// Reactions, reviews, podcasts and (for clips) trailers are dropped, and the kind's best fit ranked first (lib/references/look-search).
const rank = (kind: VideoKind, results: VideoResult[]) => rankReferences(kind, results, (v) => ({ key: v.url, title: v.title }));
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

  // Asking again: `next` is where the last answer stopped (an Archive page, or YouTube's own page token).
  const next = readCursor(searchParams.get('next'));
  const archivePage = next && /^\d+$/.test(next) ? Number(next) : 1;
  const youtubeKey = process.env.YOUTUBE_API_KEY;
  try {
    if (youtubeKey && !(next && /^\d+$/.test(next))) {
      const params = new URLSearchParams({ ...youtubeSearchParams(kind, q, next), key: youtubeKey });
      const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
        headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000), next: { revalidate: 3600 },
      });
      if (res.ok) {
        const json = (await res.json()) as { nextPageToken?: unknown };
        const results = rank(kind, parseYoutube(json));
        const token = readCursor(typeof json.nextPageToken === 'string' ? json.nextPageToken : null);
        if (results.length) return NextResponse.json({ results, kind, provider: 'youtube', next: token } satisfies VideoSearchResponse);
      }
      // A refused or empty YouTube answer falls through to the Archive rather
      // than showing nothing: the key's quota is not the writer's problem.
    }
    // Every word must match at the Archive, so a long scene query can find nothing: it tries again with fewer words.
    for (const words of [q, ...looser(q)]) {
      const params = new URLSearchParams({
        q: archiveQuery(kind, words), rows: '18', page: String(archivePage), output: 'json',
      });
      for (const field of ['identifier', 'title', 'creator', 'year']) params.append('fl[]', field);
      params.append('sort[]', 'downloads desc');
      const res = await fetch(`https://archive.org/advancedsearch.php?${params}`, {
        headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000), next: { revalidate: 3600 },
      });
      if (!res.ok) return NextResponse.json(empty(kind, true));
      const json = (await res.json()) as { response?: { numFound?: unknown } };
      const results = rank(kind, parseArchive(json));
      const found = typeof json.response?.numFound === 'number' ? json.response.numFound : 0;
      if (results.length || archivePage > 1) {
        const more = archivePage * 18 < found && archivePage < 50;
        return NextResponse.json({ results, kind, provider: 'archive', next: more ? String(archivePage + 1) : null } satisfies VideoSearchResponse);
      }
    }
    return NextResponse.json({ results: [], kind, provider: 'archive', next: null } satisfies VideoSearchResponse);
  } catch {
    return NextResponse.json(empty(kind, true));
  }
}
