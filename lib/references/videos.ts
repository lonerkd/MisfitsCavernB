// Moving-image references: clips, films and music videos for a scene.
// Two sources, one shape. Without any key, the Internet Archive's open
// collections answer (feature films, moving images). When the site sets
// YOUTUBE_API_KEY (server-only, .env.example), YouTube answers instead —
// music videos especially live there. Either way the search words are the
// brief's derived terms, shown on the button before they are sent, and a
// kept result lands in the library as a link with its source in the notes.

export const VIDEO_KINDS = ['clips', 'films', 'music-videos'] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number];

export interface VideoResult {
  id: string;
  title: string;
  url: string;
  thumbnail: string | null;
  source: string;
  creator: string | null;
  year: number | null;
}

export interface VideoSearchResponse {
  results: VideoResult[];
  kind: VideoKind;
  /** Which source answered, so the UI can say where these came from. */
  provider: 'youtube' | 'archive' | null;
  /** Where the next page starts, to ask again for new results: an Archive page number or a YouTube page token. */
  next?: string | null;
  unavailable?: boolean;
}

/** The query again with fewer words, for a source that finds nothing when every word must match ("a b c d" → "a b c" → "a b"). */
export function looser(q: string): string[] {
  const all = words(q);
  const out: string[] = [];
  for (let n = all.length - 1; n >= 2; n--) out.push(all.slice(0, n).join(' '));
  return out.slice(0, 2);
}

/** A page cursor from the address: an Archive page (1 to 50) or a YouTube page token; anything else is the first page. */
export function readCursor(v: string | null): string | null {
  if (!v) return null;
  return /^([1-9]\d?|[A-Za-z0-9_-]{4,64})$/.test(v) ? v : null;
}

const words = (q: string): string[] => q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1).slice(0, 8);

/**
 * The Internet Archive advancedsearch query for a kind. Films come from the
 * feature-films collection; clips and music videos from moving images, with
 * the kind's own words required in the metadata.
 */
export function archiveQuery(kind: VideoKind, q: string): string {
  const terms = words(q).filter((w) => !['film', 'scene', 'still', 'music', 'video'].includes(w));
  const base = terms.length ? `(${terms.join(' AND ')})` : '';
  if (kind === 'films') return [base, 'collection:feature_films'].filter(Boolean).join(' AND ');
  if (kind === 'music-videos') return [base, 'mediatype:movies', '(music AND video)'].filter(Boolean).join(' AND ');
  return [base, 'mediatype:movies'].filter(Boolean).join(' AND ');
}

interface ArchiveDoc { identifier?: unknown; title?: unknown; creator?: unknown; year?: unknown }

/** Archive identifiers are URL-safe slugs; anything else never becomes a link. */
const isIdentifier = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{1,120}$/.test(v);

export function parseArchive(json: unknown, limit = 18): VideoResult[] {
  const docs = ((json as { response?: { docs?: ArchiveDoc[] } } | null)?.response?.docs) ?? [];
  const out: VideoResult[] = [];
  for (const d of docs) {
    if (!isIdentifier(d.identifier)) continue;
    const year = Number(d.year);
    out.push({
      id: `archive:${d.identifier}`,
      title: typeof d.title === 'string' && d.title.trim() ? d.title.trim() : d.identifier,
      url: `https://archive.org/details/${d.identifier}`,
      thumbnail: `https://archive.org/services/img/${d.identifier}`,
      source: 'Internet Archive',
      creator: typeof d.creator === 'string' && d.creator.trim() ? d.creator.trim()
        : Array.isArray(d.creator) && typeof d.creator[0] === 'string' ? d.creator[0] : null,
      year: Number.isFinite(year) && year > 1800 && year < 2100 ? year : null,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** The YouTube Data API search for a kind (music videos and films have their own categories). */
export function youtubeSearchParams(kind: VideoKind, q: string, pageToken?: string | null): Record<string, string> {
  return {
    part: 'snippet', type: 'video', maxResults: '18', safeSearch: 'moderate',
    q: q.trim().slice(0, 160),
    ...(pageToken && !/^\d+$/.test(pageToken) ? { pageToken } : {}),
    ...(kind === 'music-videos' ? { videoCategoryId: '10' } : kind === 'films' ? { videoCategoryId: '1' } : {}),
  };
}

interface YoutubeItem {
  id?: { videoId?: unknown };
  snippet?: { title?: unknown; channelTitle?: unknown; publishedAt?: unknown; thumbnails?: { medium?: { url?: unknown }; default?: { url?: unknown } } };
}

export function parseYoutube(json: unknown, limit = 18): VideoResult[] {
  const items = ((json as { items?: YoutubeItem[] } | null)?.items) ?? [];
  const out: VideoResult[] = [];
  for (const item of items) {
    const videoId = item.id?.videoId;
    if (typeof videoId !== 'string' || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) continue;
    const thumb = item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url;
    const year = typeof item.snippet?.publishedAt === 'string' ? Number(item.snippet.publishedAt.slice(0, 4)) : NaN;
    out.push({
      id: `youtube:${videoId}`,
      title: typeof item.snippet?.title === 'string' && item.snippet.title.trim() ? item.snippet.title.trim() : 'YouTube video',
      url: `https://www.youtube.com/watch?v=${videoId}`,
      thumbnail: typeof thumb === 'string' && thumb.startsWith('https://') ? thumb : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      source: 'YouTube',
      creator: typeof item.snippet?.channelTitle === 'string' && item.snippet.channelTitle.trim() ? item.snippet.channelTitle.trim() : null,
      year: Number.isFinite(year) && year > 1800 ? year : null,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** The notes a kept video carries: what it is, who made it, where it came from. */
export function videoNotes(v: VideoResult, kind: VideoKind): string {
  const label = kind === 'films' ? 'Film' : kind === 'music-videos' ? 'Music video' : 'Clip';
  return [
    `${label}: ${v.title}${v.year ? ` (${v.year})` : ''}`,
    v.creator ? `By ${v.creator}` : '',
    `Source: ${v.source}, ${v.url}`,
  ].filter(Boolean).join('\n');
}

export async function searchVideos(query: string, kind: VideoKind, cursor?: string | null): Promise<VideoSearchResponse> {
  const q = query.trim();
  if (!q) return { results: [], kind, provider: null };
  try {
    const res = await fetch(`/api/references/videos?q=${encodeURIComponent(q)}&kind=${kind}${cursor ? `&next=${encodeURIComponent(cursor)}` : ''}`);
    if (!res.ok) return { results: [], kind, provider: null, unavailable: true };
    return res.json();
  } catch {
    return { results: [], kind, provider: null, unavailable: true };
  }
}
