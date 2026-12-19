import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { referenceSearchQuerySchema } from '@/lib/validation';
import { readWikipedia, wikipediaSearchUrl, type WikiSearchResponse } from '@/lib/references/wiki';

// Wikipedia articles for a reference search (lib/references/wiki). Only the
// fixed Wikipedia search address is fetched; Wikimedia asks every client to
// name itself, which the User-Agent does.
const UA = 'MisfitsCavern/1.0 (reference search; https://misfitscavern.com)';

export async function GET(req: NextRequest) {
  const limit = checkRateLimit(getClientIp(req), { maxRequests: 40, windowMs: 60_000, scope: 'wiki' });
  if (!limit.allowed) return NextResponse.json({ results: [], more: false, unavailable: true } satisfies WikiSearchResponse, { status: 429, headers: { 'X-RateLimit-Reset': limit.resetAt.toString() } });
  const { searchParams } = new URL(req.url);
  const parsed = referenceSearchQuerySchema.safeParse({ q: searchParams.get('q') ?? undefined, page: searchParams.get('page') ?? undefined });
  if (!parsed.success) return NextResponse.json({ results: [], more: false } satisfies WikiSearchResponse, { status: 400 });
  const { q, page } = parsed.data;
  if (!q) return NextResponse.json({ results: [], more: false } satisfies WikiSearchResponse);
  try {
    const res = await fetch(wikipediaSearchUrl(q, page), { headers: { 'User-Agent': UA, 'Api-User-Agent': UA }, signal: AbortSignal.timeout(8000), next: { revalidate: 3600 } });
    if (!res.ok) return NextResponse.json({ results: [], more: false, unavailable: true } satisfies WikiSearchResponse);
    return NextResponse.json(readWikipedia(await res.json()) satisfies WikiSearchResponse);
  } catch {
    return NextResponse.json({ results: [], more: false, unavailable: true } satisfies WikiSearchResponse);
  }
}
