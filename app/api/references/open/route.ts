import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { referenceSearchQuerySchema } from '@/lib/validation';
import { OPEN_SOURCES, articUrl, openLibraryUrl, readArtic, readOpenLibrary, type OpenSearchResponse, type OpenSource } from '@/lib/references/open-sources';

// Books (Open Library) and public-domain art (the Art Institute of Chicago)
// for a reference search (lib/references/open-sources). Only these two fixed
// hosts are fetched. The Art Institute asks clients to name themselves.
const UA = 'MisfitsCavern/1.0 (reference search; https://misfitscavern.com)';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const source = OPEN_SOURCES.find((s) => s === searchParams.get('source')) as OpenSource | undefined;
  if (!source) return NextResponse.json({ results: [], source: 'books' } satisfies OpenSearchResponse, { status: 400 });
  const limit = checkRateLimit(getClientIp(req), { maxRequests: 40, windowMs: 60_000, scope: 'open-refs' });
  if (!limit.allowed) return NextResponse.json({ results: [], source, unavailable: true } satisfies OpenSearchResponse, { status: 429, headers: { 'X-RateLimit-Reset': limit.resetAt.toString() } });
  const parsed = referenceSearchQuerySchema.safeParse({ q: searchParams.get('q') ?? undefined, page: searchParams.get('page') ?? undefined });
  if (!parsed.success) return NextResponse.json({ results: [], source } satisfies OpenSearchResponse, { status: 400 });
  const q = parsed.data.q;
  if (!q) return NextResponse.json({ results: [], source } satisfies OpenSearchResponse);
  try {
    const page = parsed.data.page;
    const url = source === 'books' ? openLibraryUrl(q, page) : articUrl(q, page);
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'AIC-User-Agent': UA }, signal: AbortSignal.timeout(9000), next: { revalidate: 3600 } });
    if (!res.ok) return NextResponse.json({ results: [], source, unavailable: true } satisfies OpenSearchResponse);
    const json = await res.json();
    return NextResponse.json({ results: source === 'books' ? readOpenLibrary(json) : readArtic(json), source } satisfies OpenSearchResponse);
  } catch {
    return NextResponse.json({ results: [], source, unavailable: true } satisfies OpenSearchResponse);
  }
}
