// Spotify track search for a scene: filtered, ranked and fresh on every ask.
// Spotify's search has no genre or "spoken word" filter, so this pages it
// (Development Mode allows ten results a page), drops what lib/music/rank
// calls spoken word, leaves out what the project saved and what this search
// already showed, and ranks score and soundtrack first. The same words asked
// again page on (lib/references/fresh); when every page has been shown, the
// search starts over and says so.

import { rankMusic } from '../music/rank';
import { recall, remember, restart, searchKey } from '../references/fresh';
import { searchSpotify } from './search';

export interface SpotifyTrackLike {
  id: string;
  uri: string;
  name: string;
  artists?: { name: string }[];
  album?: { name?: string };
  duration_ms?: number;
}

export interface FreshTracks<T> {
  items: T[];
  /** Every result for these words had been shown, so the search began again from the first page. */
  startedOver: boolean;
}

type Fetch<T> = (query: string, offset: number) => Promise<T[]>;

const PAGE = 10;
/** Spotify serves search results up to an offset of a hundred or so; past it there is nothing new. */
const LAST_OFFSET = 90;
/** Enough rows to fill the grid after filtering. */
const WANT = 8;
/** Pages read for one ask, at most (each is one Spotify request). */
const MAX_PAGES = 3;

const read = (t: SpotifyTrackLike) => ({ key: t.uri, title: t.name, album: t.album?.name ?? null, artist: t.artists?.[0]?.name ?? null, durationMs: t.duration_ms ?? null });

/**
 * Music for `query`: up to a few Spotify pages from where this search last
 * stopped, ranked, with `saved` (project audio uris) and anything already
 * shown for these words left out.
 */
export async function freshTracks<T extends SpotifyTrackLike>(query: string, saved: ReadonlySet<string> = new Set(), fetchPage: Fetch<T> = (q, o) => searchSpotify<T>(q, 'track', o)): Promise<FreshTracks<T>> {
  const key = searchKey('spotify-track', query);
  const mem = recall(key);

  const gather = async (from: number, exclude: ReadonlySet<string>) => {
    const raw: T[] = [];
    let offset = from;
    let ranked: T[] = [];
    for (let pages = 0; pages < MAX_PAGES && offset <= LAST_OFFSET; pages++) {
      const page = await fetchPage(query, offset);
      raw.push(...page);
      offset = page.length ? offset + PAGE : LAST_OFFSET + PAGE;
      ranked = rankMusic(raw, read, exclude);
      if (ranked.length >= WANT) break;
    }
    return { ranked, offset };
  };

  let { ranked, offset } = await gather(mem.next, new Set([...mem.seen, ...saved]));
  let startedOver = false;
  if (!ranked.length && mem.seen.size) {
    restart(key);
    startedOver = true;
    ({ ranked, offset } = await gather(0, saved));
  }
  remember(key, ranked.map((t) => t.uri), offset);
  return { items: ranked, startedOver };
}
