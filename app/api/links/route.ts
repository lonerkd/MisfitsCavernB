import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { linkDetails } from '@/lib/integrations/link-details';
import { fetchPublicPage } from '@/lib/integrations/safe-fetch';

// What a pasted link is, from public sources: the logic is lib/integrations/link-details (shared with the spark unfurl); this
// route adds the rate limit, the address check and the two real fetchers. Any page other than a fixed provider endpoint is fetched
// through lib/integrations/safe-fetch, which refuses internal addresses, follows redirects by hand and reads only an HTML page's start.

const UA = 'MisfitsCavern/1.0 (link-details; +https://misfitscavern.com)';

const MAX_BYTES = 2_000_000;

async function fetchText(url: string, accept: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: accept, 'User-Agent': 'MisfitsCavern/1.0 (link-details)' },
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 600 },
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text.length > MAX_BYTES ? null : text;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const rateLimit = checkRateLimit(getClientIp(req), { maxRequests: 30, windowMs: 60_000, scope: 'links' });
  if (!rateLimit.allowed) {
    return NextResponse.json({ type: 'none' }, { status: 429, headers: { 'X-RateLimit-Reset': rateLimit.resetAt.toString() } });
  }
  const url = new URL(req.url).searchParams.get('url') ?? '';
  if (!url || url.length > 2000) return NextResponse.json({ type: 'none' }, { status: 400 });
  return NextResponse.json(await linkDetails(url, { fetchText, fetchPage: (u) => fetchPublicPage(u, { userAgent: UA }) }));
}
