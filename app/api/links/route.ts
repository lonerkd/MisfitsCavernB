import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import { oembedEndpoint, pinterestBoardFeed, readOembed, readPinterestRss } from '@/lib/integrations/links';
import { isPinterestPin, pinFromPage, readPageMeta, readWikipediaSummary, wikipediaSummaryUrl } from '@/lib/integrations/page-meta';
import { fetchPublicPage } from '@/lib/integrations/safe-fetch';

// What a pasted link is, from public sources (lib/integrations/links and
// page-meta): a YouTube/Vimeo video's real title and thumbnail, a public
// Pinterest board's pins, a single pin's picture, a Wikipedia article's
// summary, or any other page's own title, description and picture. Video,
// board and Wikipedia answers come from fixed provider endpoints built from a
// checked address. Any other page is fetched itself, through
// lib/integrations/safe-fetch, which refuses internal addresses, follows
// redirects by hand and reads only an HTML page's start.

const UA = 'MisfitsCavern/1.0 (link-details; +https://misfitscavern.com)';

const MAX_BYTES = 2_000_000;

// The only hosts this route ever asks: the builders in lib/integrations only produce these.
const ALLOWED_HOSTS = /^(www\.youtube\.com|vimeo\.com|www\.pinterest\.com|[a-z]{2,3}(-[a-z]+)?\.wikipedia\.org)$/;

async function fetchText(url: string, accept: string): Promise<string | null> {
  try {
    const target = new URL(url);
    if (target.protocol !== 'https:' || !ALLOWED_HOSTS.test(target.hostname)) return null;
    const res = await fetch(target.href, {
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

  const oembed = oembedEndpoint(url);
  if (oembed) {
    const text = await fetchText(oembed, 'application/json');
    let details = null;
    try { details = text ? readOembed(JSON.parse(text)) : null; } catch { details = null; }
    return NextResponse.json(details ? { type: 'video', details } : { type: 'none' });
  }

  const feed = pinterestBoardFeed(url);
  if (feed) {
    const xml = await fetchText(feed, 'application/rss+xml, application/xml');
    if (!xml) return NextResponse.json({ type: 'board', board: null, pins: [], error: 'That board is private, empty, or Pinterest didn’t answer.' });
    return NextResponse.json({ type: 'board', ...readPinterestRss(xml) });
  }

  const summary = wikipediaSummaryUrl(url);
  if (summary) {
    const text = await fetchText(summary, 'application/json');
    let details = null;
    try { details = text ? readWikipediaSummary(JSON.parse(text)) : null; } catch { details = null; }
    if (details) return NextResponse.json({ type: 'page', details });
  }

  // A bare http address is asked for over https: the page is the same, the connection is not.
  const page = await fetchPublicPage(url.trim().replace(/^http:\/\//i, 'https://'), { userAgent: UA });
  const details = page ? readPageMeta(page.html, page.url) : null;
  if (!details) return NextResponse.json({ type: 'none' });
  if (isPinterestPin(url)) {
    const pin = pinFromPage(details, page!.url);
    if (pin) return NextResponse.json({ type: 'pin', pin });
  }
  return NextResponse.json({ type: 'page', details });
}
