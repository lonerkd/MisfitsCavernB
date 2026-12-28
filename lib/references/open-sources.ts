// References beyond film, from open sources with no key, each kept with its
// credit (BACKLOG 3.80, the creative core, workstream E):
//
// - Books: Open Library (the Internet Archive's catalogue): title, author,
//   year and cover, for a novel's comparables, a period's reading, a design's
//   type specimens.
// - Art: the Art Institute of Chicago's public-domain collection (CC0
//   images): title, artist, date and the picture, for a look, a palette, a
//   period, a composition.
//
// Pure: app/api/references/open fetches, only ever these two fixed hosts.

export const OPEN_SOURCES = ['books', 'art'] as const;
export type OpenSource = (typeof OPEN_SOURCES)[number];

export interface OpenResult {
  id: string;
  title: string;
  creator: string | null;
  year: string | null;
  thumbnail: string | null;
  /** The work's own page at its source: what a kept reference links to. */
  url: string;
  source: 'Open Library' | 'Art Institute of Chicago';
}

export interface OpenSearchResponse {
  results: OpenResult[];
  source: OpenSource;
  unavailable?: boolean;
}

const text = (v: unknown, n = 200): string | null => {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  const s = String(v).replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, n) : null;
};

export const PAGE_SIZE = 18;

export function openLibraryUrl(q: string, page = 1): string {
  return `https://openlibrary.org/search.json?${new URLSearchParams({ q, page: String(page), limit: String(PAGE_SIZE), fields: 'key,title,author_name,first_publish_year,cover_i' })}`;
}

export function readOpenLibrary(json: unknown): OpenResult[] {
  const docs = (json as { docs?: unknown })?.docs;
  if (!Array.isArray(docs)) return [];
  return (docs as Record<string, unknown>[]).flatMap((d) => {
    const key = typeof d.key === 'string' && /^\/works\/OL\d+W$/.test(d.key) ? d.key : null;
    const title = text(d.title);
    if (!key || !title) return [];
    const cover = typeof d.cover_i === 'number' && d.cover_i > 0 ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null;
    const authors = Array.isArray(d.author_name) ? (d.author_name as unknown[]).map((a) => text(a, 80)).filter(Boolean).slice(0, 2).join(', ') : '';
    return [{ id: `ol:${key.slice(7)}`, title, creator: authors || null, year: text(d.first_publish_year, 8), thumbnail: cover, url: `https://openlibrary.org${key}`, source: 'Open Library' as const }];
  });
}

export function articUrl(q: string, page = 1): string {
  return `https://api.artic.edu/api/v1/artworks/search?${new URLSearchParams({
    q, page: String(page), limit: String(PAGE_SIZE), fields: 'id,title,artist_title,date_display,image_id,is_public_domain',
    'query[term][is_public_domain]': 'true',
  })}`;
}

export function readArtic(json: unknown): OpenResult[] {
  const data = (json as { data?: unknown })?.data;
  if (!Array.isArray(data)) return [];
  return (data as Record<string, unknown>[]).flatMap((a) => {
    const id = typeof a.id === 'number' ? a.id : null;
    const title = text(a.title);
    const image = typeof a.image_id === 'string' && /^[a-f0-9-]{8,64}$/i.test(a.image_id) ? a.image_id : null;
    // Only the public-domain works, whose images are CC0, and only with a picture: a reference without one says nothing.
    if (id == null || !title || !image || a.is_public_domain !== true) return [];
    return [{ id: `artic:${id}`, title, creator: text(a.artist_title, 120), year: text(a.date_display, 40), thumbnail: `https://www.artic.edu/iiif/2/${image}/full/400,/0/default.jpg`, url: `https://www.artic.edu/artworks/${id}`, source: 'Art Institute of Chicago' as const }];
  });
}

/** The notes a kept book or artwork carries: who made it, when, and where it came from, for credit. */
export function openNotes(r: OpenResult): string {
  const by = [r.creator, r.year].filter(Boolean).join(', ');
  const licence = r.source === 'Art Institute of Chicago' ? ' (public domain, CC0)' : '';
  return [by ? `By ${by}` : null, `From ${r.source}${licence}: ${r.url}`].filter(Boolean).join('\n');
}

export async function searchOpen(source: OpenSource, q: string, page = 1): Promise<OpenSearchResponse> {
  const term = q.trim();
  if (!term) return { results: [], source };
  try {
    const res = await fetch(`/api/references/open?source=${source}&q=${encodeURIComponent(term)}${page > 1 ? `&page=${page}` : ''}`);
    if (!res.ok) return { results: [], source, unavailable: true };
    return (await res.json()) as OpenSearchResponse;
  } catch {
    return { results: [], source, unavailable: true };
  }
}
