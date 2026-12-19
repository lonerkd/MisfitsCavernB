// The Wikimedia side of reference search, no key needed:
//
// - Wikimedia Commons answers image searches when Openverse can't (refused,
//   rate-limited, or nothing found), with each file's creator kept for credit.
// - Wikipedia answers the Wiki search in Find: articles about a place, a
//   period, a film, a craft, each with its first lines and picture, kept in
//   the library as a link with that summary in its notes.
//
// Pure: the routes fetch, only ever these fixed hosts.

import type { ReferenceResult } from './search';

export const WIKI_PAGE_SIZE = 12;
export const COMMONS_PAGE_SIZE = 24;

export interface WikiArticle {
  id: string;
  title: string;
  summary: string | null;
  thumbnail: string | null;
  url: string;
}

export interface WikiSearchResponse {
  results: WikiArticle[];
  /** More articles after these. */
  more: boolean;
  unavailable?: boolean;
}

const strip = (s: unknown, n: number): string | null => {
  if (typeof s !== 'string') return null;
  const t = s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, n) : null;
};
const httpsOn = (v: unknown, host: RegExp): string | null => {
  if (typeof v !== 'string') return null;
  try { const u = new URL(v); return u.protocol === 'https:' && host.test(u.hostname) ? u.toString() : null; } catch { return null; }
};

export function commonsSearchUrl(q: string, page: number): string {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2',
    generator: 'search', gsrnamespace: '6', gsrsearch: `${q} filetype:bitmap`,
    gsrlimit: String(COMMONS_PAGE_SIZE), gsroffset: String((page - 1) * COMMONS_PAGE_SIZE),
    prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '400', iiextmetadatafilter: 'Artist|ObjectName|LicenseShortName',
  });
  return `https://commons.wikimedia.org/w/api.php?${params}`;
}

/** A Commons search answer as reference results, in Commons' own order, and whether more follow. */
export function readCommons(json: unknown): { results: ReferenceResult[]; more: boolean } {
  const o = json as { query?: { pages?: unknown[] }; continue?: unknown } | null;
  const pages = Array.isArray(o?.query?.pages) ? (o!.query!.pages as Record<string, unknown>[]) : [];
  const results = pages
    .slice()
    .sort((a, b) => Number(a.index ?? 0) - Number(b.index ?? 0))
    .flatMap((p) => {
      const info = Array.isArray(p.imageinfo) ? (p.imageinfo[0] as Record<string, unknown>) : null;
      const meta = (info?.extmetadata ?? {}) as Record<string, { value?: unknown } | undefined>;
      const thumb = httpsOn(info?.thumburl, /^upload\.wikimedia\.org$/);
      const full = httpsOn(info?.url, /^upload\.wikimedia\.org$/);
      const page = httpsOn(info?.descriptionurl, /(^|\.)wikimedia\.org$/);
      if (!thumb || !full || p.pageid == null) return [];
      const fileTitle = typeof p.title === 'string' ? p.title.replace(/^File:/, '').replace(/\.[a-z0-9]{2,5}$/i, '') : 'Untitled';
      return [{
        id: `commons:${String(p.pageid)}`,
        title: strip(meta.ObjectName?.value, 200) ?? fileTitle.slice(0, 200),
        thumbnail: thumb,
        url: full,
        source: 'Wikimedia Commons',
        sourceUrl: page ?? full,
        creator: strip(meta.Artist?.value, 120) ?? undefined,
      } satisfies ReferenceResult];
    });
  return { results, more: !!o?.continue };
}

export function wikipediaSearchUrl(q: string, page: number): string {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2',
    generator: 'search', gsrsearch: q, gsrlimit: String(WIKI_PAGE_SIZE), gsroffset: String((page - 1) * WIKI_PAGE_SIZE),
    prop: 'pageimages|extracts|info', exintro: '1', explaintext: '1', exsentences: '2', exlimit: 'max',
    piprop: 'thumbnail', pithumbsize: '320', inprop: 'url',
  });
  return `https://en.wikipedia.org/w/api.php?${params}`;
}

/** A Wikipedia search answer as articles, in the search's own order. */
export function readWikipedia(json: unknown): { results: WikiArticle[]; more: boolean } {
  const o = json as { query?: { pages?: unknown[] }; continue?: unknown } | null;
  const pages = Array.isArray(o?.query?.pages) ? (o!.query!.pages as Record<string, unknown>[]) : [];
  const results = pages
    .slice()
    .sort((a, b) => Number(a.index ?? 0) - Number(b.index ?? 0))
    .flatMap((p) => {
      const url = httpsOn(p.fullurl, /(^|\.)wikipedia\.org$/);
      const title = strip(p.title, 200);
      if (!url || !title || p.pageid == null) return [];
      const thumb = p.thumbnail as { source?: unknown } | undefined;
      return [{ id: `wiki:${String(p.pageid)}`, title, summary: strip(p.extract, 400), thumbnail: httpsOn(thumb?.source, /^upload\.wikimedia\.org$/), url }];
    });
  return { results, more: !!o?.continue };
}

/** The notes a kept article carries: its first lines and where it came from. */
export function articleNotes(a: WikiArticle): string {
  return [a.summary, `From Wikipedia: ${a.url}`].filter(Boolean).join('\n\n');
}

export async function searchWiki(q: string, page = 1): Promise<WikiSearchResponse> {
  const term = q.trim();
  if (!term) return { results: [], more: false };
  try {
    const res = await fetch(`/api/references/wiki?q=${encodeURIComponent(term)}&page=${page}`);
    if (!res.ok) return { results: [], more: false, unavailable: true };
    return (await res.json()) as WikiSearchResponse;
  } catch {
    return { results: [], more: false, unavailable: true };
  }
}
