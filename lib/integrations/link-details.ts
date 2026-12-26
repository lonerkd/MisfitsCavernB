// What a pasted link is, from public sources (lib/integrations/links and page-meta): a YouTube or Vimeo video's real title and
// thumbnail, a public Pinterest board's pins, a single pin's picture, a Wikipedia article's summary, or any other page's own title,
// description and picture. Video, board and Wikipedia answers come from fixed provider endpoints built from a checked address. Any
// other page is fetched itself, through lib/integrations/safe-fetch, which refuses internal addresses, follows redirects by hand and
// reads only an HTML page's start.
//
// Moved out of app/api/links (BACKLOG 3.88, slice 6) so the link unfurl for kept sparks uses the same logic; the two fetchers are
// passed in, so tests never reach the internet. app/api/links answers exactly as before.

import { oembedEndpoint, pinterestBoardFeed, readOembed, readPinterestRss, type LinkDetails, type Pin } from './links';
import { isPinterestPin, pinFromPage, readPageMeta, readWikipediaSummary, wikipediaSummaryUrl, type PageDetails } from './page-meta';
import type { FetchedPage } from './safe-fetch';

export type LinkResult =
  | { type: 'video'; details: LinkDetails }
  | { type: 'board'; board: string | null; pins: Pin[]; error?: string }
  | { type: 'pin'; pin: Pin }
  | { type: 'page'; details: PageDetails }
  | { type: 'none' };

export interface LinkDeps {
  /** A provider endpoint's text (fixed hosts only), or null. */
  fetchText: (url: string, accept: string) => Promise<string | null>;
  /** A public page's start, through the guarded fetcher, or null. */
  fetchPage: (url: string) => Promise<FetchedPage | null>;
}

const json = (text: string | null): unknown => { try { return text ? JSON.parse(text) : null; } catch { return null; } };

export async function linkDetails(url: string, deps: LinkDeps): Promise<LinkResult> {
  const oembed = oembedEndpoint(url);
  if (oembed) {
    const details = readOembed(json(await deps.fetchText(oembed, 'application/json')));
    return details ? { type: 'video', details } : { type: 'none' };
  }

  const feed = pinterestBoardFeed(url);
  if (feed) {
    const xml = await deps.fetchText(feed, 'application/rss+xml, application/xml');
    if (!xml) return { type: 'board', board: null, pins: [], error: 'That board is private, empty, or Pinterest didn’t answer.' };
    return { type: 'board', ...readPinterestRss(xml) };
  }

  const summary = wikipediaSummaryUrl(url);
  if (summary) {
    const details = readWikipediaSummary(json(await deps.fetchText(summary, 'application/json')));
    if (details) return { type: 'page', details };
  }

  // A bare http address is asked for over https: the page is the same, the connection is not.
  const page = await deps.fetchPage(url.trim().replace(/^http:\/\//i, 'https://'));
  const details = page ? readPageMeta(page.html, page.url) : null;
  if (!details) return { type: 'none' };
  if (isPinterestPin(url)) {
    const pin = pinFromPage(details, page!.url);
    if (pin) return { type: 'pin', pin };
  }
  return { type: 'page', details };
}
