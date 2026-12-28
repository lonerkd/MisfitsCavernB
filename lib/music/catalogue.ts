// Song search without a Spotify connection. The Apple (iTunes) Search API and
// Deezer's search both answer with no key and a 30-second preview of each
// song, so anyone can find a track for a scene and hear it before deciding.
// Spotify is the connection that plays, tags and saves; from here a song is
// one tap from its Spotify search. Pure: app/api/music/search does the
// fetching, only ever to these two hosts.

import { rankMusic } from './rank';

export interface CatalogueTrack {
  id: string;
  title: string;
  artist: string;
  album: string | null;
  artwork: string | null;
  /** A 30-second preview (https), when the catalogue has one. */
  previewUrl: string | null;
  /** The song's own page at the catalogue that found it. */
  pageUrl: string | null;
  durationMs: number | null;
  /** The catalogue's own genre, where it gives one (Apple's primaryGenreName); lib/music/rank drops spoken word by it. */
  genre?: string | null;
  source: 'apple' | 'deezer';
}

export interface CatalogueResponse {
  tracks: CatalogueTrack[];
  source: CatalogueTrack['source'] | null;
  /** The search could not be run: not the same as finding nothing. */
  unavailable?: boolean;
}

const https = (v: unknown, hosts: RegExp): string | null => {
  if (typeof v !== 'string' || v.length > 1000) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && hosts.test(u.hostname) ? u.toString() : null;
  } catch { return null; }
};
const text = (v: unknown, n = 200): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, n) : null;
};
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null);

const APPLE_HOSTS = /(^|\.)(mzstatic\.com|apple\.com)$/;
const DEEZER_HOSTS = /(^|\.)(dzcdn\.net|deezer\.com)$/;

export const appleSearchUrl = (q: string, limit = 20) =>
  `https://itunes.apple.com/search?${new URLSearchParams({ term: q, media: 'music', entity: 'song', limit: String(limit) })}`;
export const deezerSearchUrl = (q: string, limit = 20) =>
  `https://api.deezer.com/search?${new URLSearchParams({ q, limit: String(limit) })}`;

/** An Apple Search API answer, kept only where it looks right. */
export function readApple(json: unknown): CatalogueTrack[] {
  const results = (json as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  const out: CatalogueTrack[] = [];
  for (const r of results as Record<string, unknown>[]) {
    if (!r || r.kind !== 'song') continue;
    const title = text(r.trackName), artist = text(r.artistName, 120);
    if (!title || !artist || r.trackId == null) continue;
    const art = https(r.artworkUrl100, APPLE_HOSTS);
    out.push({
      id: `apple:${String(r.trackId)}`,
      title,
      artist,
      album: text(r.collectionName),
      // The 100 px artwork is the documented one; the same address serves larger squares.
      artwork: art ? art.replace(/\/100x100bb\./, '/300x300bb.') : null,
      previewUrl: https(r.previewUrl, APPLE_HOSTS),
      pageUrl: https(r.trackViewUrl, APPLE_HOSTS),
      durationMs: num(r.trackTimeMillis),
      genre: text(r.primaryGenreName, 60),
      source: 'apple',
    });
  }
  return out;
}

/** A Deezer search answer, kept only where it looks right. */
export function readDeezer(json: unknown): CatalogueTrack[] {
  const data = (json as { data?: unknown })?.data;
  if (!Array.isArray(data)) return [];
  const out: CatalogueTrack[] = [];
  for (const r of data as Record<string, unknown>[]) {
    if (!r || (r.type && r.type !== 'track')) continue;
    const artistObj = r.artist as Record<string, unknown> | undefined;
    const albumObj = r.album as Record<string, unknown> | undefined;
    const title = text(r.title), artist = text(artistObj?.name, 120);
    if (!title || !artist || r.id == null) continue;
    out.push({
      id: `deezer:${String(r.id)}`,
      title,
      artist,
      album: text(albumObj?.title),
      artwork: https(albumObj?.cover_medium, DEEZER_HOSTS),
      previewUrl: https(r.preview, DEEZER_HOSTS),
      pageUrl: https(r.link, DEEZER_HOSTS),
      durationMs: num(r.duration) ? (num(r.duration) as number) * 1000 : null,
      source: 'deezer',
    });
  }
  return out;
}

/** Music for a scene, best fit first: spoken word (stand-up, podcasts, audiobooks) out, scores and soundtracks first (lib/music/rank). */
export function rankCatalogue(tracks: CatalogueTrack[]): CatalogueTrack[] {
  return rankMusic(tracks, (t) => ({ key: t.id, title: t.title, album: t.album, artist: t.artist, genre: t.genre ?? null, durationMs: t.durationMs }));
}

/** The same song twice (another release, a remaster) shows once. */
export function dedupeTracks(tracks: CatalogueTrack[]): CatalogueTrack[] {
  const seen = new Set<string>();
  return tracks.filter((t) => {
    const key = `${t.title.toLowerCase().replace(/\s*[([].*?(remaster|version|edit|mono|stereo).*?[)\]]/g, '').trim()}|${t.artist.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The song's search on Spotify, where it can be played in full, tagged and saved. */
export function spotifySearchLink(t: Pick<CatalogueTrack, 'title' | 'artist'>): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${t.title} ${t.artist}`.slice(0, 200))}`;
}

export async function searchCatalogue(q: string): Promise<CatalogueResponse> {
  const term = q.trim();
  if (!term) return { tracks: [], source: null };
  try {
    const res = await fetch(`/api/music/search?q=${encodeURIComponent(term)}`);
    if (!res.ok) return { tracks: [], source: null, unavailable: true };
    return (await res.json()) as CatalogueResponse;
  } catch {
    return { tracks: [], source: null, unavailable: true };
  }
}
