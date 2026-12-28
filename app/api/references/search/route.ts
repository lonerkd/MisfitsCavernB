import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { referenceSearchQuerySchema } from '@/lib/validation';
import { commonsSearchUrl, readCommons } from '@/lib/references/wiki';
import type { ReferenceResult, ReferenceSearchResponse } from '@/lib/references/search';
import { rankReferences } from '@/lib/references/look-search';

// Openly licensed images for a reference search. Openverse answers first;
// when it refuses (its anonymous rate limit), fails or finds nothing,
// Wikimedia Commons answers instead, so a search is unavailable only when
// both are. The answer names which one it came from.
const UA = 'MisfitsCavern/1.0 (reference search; https://misfitscavern.com)';

type Openverse = { results?: Record<string, unknown>[]; page_count?: number };

// Logos, diagrams, maps and text are not reference frames; the same picture twice shows once.
const frames = (results: ReferenceResult[], stills: boolean) => rankReferences(stills ? 'stills' : 'images', results, (r) => ({ key: r.url, title: r.title }));

async function openverse(q: string, page: number, stills: boolean): Promise<ReferenceSearchResponse | null> {
  try {
    // A scene's stills want photographs in a wide frame, the shape of a film still.
    const shape = stills ? '&category=photograph&aspect_ratio=wide' : '';
    const res = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page=${page}&page_size=24&mature=false${shape}`,
      { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000), next: { revalidate: 300 } },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Openverse;
    const results: ReferenceResult[] = (data.results || [])
      .filter((r) => typeof r.url === 'string' && String(r.url).startsWith('https://'))
      .map((r) => ({
        id: String(r.id),
        title: String(r.title || 'Untitled'),
        thumbnail: String(r.thumbnail || r.url),
        url: String(r.url),
        source: String(r.source || r.provider || 'web'),
        sourceUrl: String(r.foreign_landing_url || r.url),
        creator: r.creator ? String(r.creator) : undefined,
      }));
    return { results: frames(results, stills), totalPages: data.page_count || 1, page, provider: 'openverse' };
  } catch {
    return null;
  }
}

async function commons(q: string, page: number, stills: boolean): Promise<ReferenceSearchResponse | null> {
  try {
    const res = await fetch(commonsSearchUrl(q, page), { headers: { 'User-Agent': UA, 'Api-User-Agent': UA }, signal: AbortSignal.timeout(8000), next: { revalidate: 300 } });
    if (!res.ok) return null;
    const { results, more } = readCommons(await res.json());
    return { results: frames(results, stills), totalPages: more ? page + 1 : page, page, provider: 'commons' };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  // Open endpoint that fans out to third-party APIs — cap it so it can't be
  // used to hammer them (or us) from one client.
  const rateLimit = checkRateLimit(getClientIp(req), { maxRequests: 60, windowMs: 60_000, scope: 'search' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { results: [], totalPages: 0, page: 1, unavailable: true } satisfies ReferenceSearchResponse,
      { status: 429, headers: { 'X-RateLimit-Reset': rateLimit.resetAt.toString() } },
    );
  }

  const { searchParams } = new URL(req.url);
  const parsed = referenceSearchQuerySchema.safeParse({
    q: searchParams.get('q') ?? undefined,
    page: searchParams.get('page') ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ results: [], totalPages: 0, page: 1 } satisfies ReferenceSearchResponse, { status: 400 });
  }
  const { q, page } = parsed.data;
  if (!q) return NextResponse.json({ results: [], totalPages: 0, page: 1 } satisfies ReferenceSearchResponse);

  // Paging stays with the source that answered the first page.
  const from = searchParams.get('from');
  const stills = searchParams.get('kind') === 'stills';
  if (from === 'commons') {
    return NextResponse.json((await commons(q, page, stills)) ?? { results: [], totalPages: 0, page, unavailable: true });
  }
  const first = await openverse(q, page, stills);
  if (first && (first.results.length || from === 'openverse')) return NextResponse.json(first);
  const fallback = await commons(q, page, stills);
  if (fallback) return NextResponse.json(fallback);
  // Unavailable is not "nothing found": the UI says which one happened.
  return NextResponse.json(first ?? { results: [], totalPages: 0, page, unavailable: true });
}
