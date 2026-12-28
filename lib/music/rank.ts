// Music results, filtered and ranked for a scene (owner, 2026-12-28: "no
// results filtered"). A catalogue search for mood words also finds spoken
// word: stand-up albums, radio stories, podcasts, audiobooks. Those never
// score a scene, so they are dropped; what is left is ranked so score,
// soundtrack and instrumental tracks come first. What the project already
// saved, and what this search already showed, are left out too.
//
// Pure: the Sound room and app/api/music/search call it.

export interface MusicCandidate {
  title: string;
  album?: string | null;
  artist?: string | null;
  /** The catalogue's own genre, where it gives one (Apple does). */
  genre?: string | null;
  durationMs?: number | null;
}

/** Words that mark spoken word, on a title, an album or an artist. */
const SPOKEN = /\b(stand[- ]?up|comed(y|ian|ians)|comedy central|podcasts?|episodes? \d+|audio ?books?|chapter \d+|unabridged|abridged|read by|narrated by|interviews?|monologues?|lectures?|sermons?|radio (show|play|drama|hour)|skits?|bedtime stor(y|ies)|asmr|guided meditation|affirmations|roast of)\b/i;

/** Catalogue genres that are never music for a scene. */
const SPOKEN_GENRE = /^(comedy|stand-?up comedy|spoken word|podcasts?|audiobooks?|books|talk|news|kids? (stories|&? ?family)|fitness( & workout)?)$/i;

/** An album or title that is plainly a score or soundtrack. */
const STRONG_SCORE = /\b(original (motion picture |series |film |television |video game )?(score|soundtrack)|o\.?s\.?t\.?|soundtrack|film score|music from (the )?(motion picture|film|series|original)|score)\b/i;

/** Softer signs of instrumental, cinematic music. */
const SOFT_SCORE = /\b(theme|suite|instrumental|orchestral|orchestra|piano|strings|ambient|cinematic|nocturne|prelude|overture|interlude|underscore)\b/i;

const SCORE_GENRE = /soundtrack|score|classical|ambient|instrumental|new age|electronic|jazz|orchestral/i;

const fields = (c: MusicCandidate) => [c.title, c.album, c.artist].filter(Boolean).join(' · ');

/** True when the result is spoken word, not music: a catalogue genre says so, or its words do and nothing says it is a score. */
export function isSpoken(c: MusicCandidate): boolean {
  if (c.genre && SPOKEN_GENRE.test(c.genre.trim())) return true;
  const all = fields(c);
  if (SPOKEN.test(all) && !STRONG_SCORE.test(`${c.album ?? ''} ${c.title}`)) return true;
  // A track over twelve minutes with no sign of music is a story or a set, not a cue.
  if ((c.durationMs ?? 0) > 12 * 60_000 && !STRONG_SCORE.test(all) && !SOFT_SCORE.test(all)) return true;
  return false;
}

/** How well a result fits a scene's score: higher first; 0 is a plain song. */
export function scoreFit(c: MusicCandidate): number {
  const all = fields(c);
  let n = 0;
  if (STRONG_SCORE.test(`${c.album ?? ''} ${c.title}`)) n += 3;
  if (SOFT_SCORE.test(all)) n += 1;
  if (c.genre && SCORE_GENRE.test(c.genre)) n += 2;
  return n;
}

/**
 * The results worth showing, best fit first: spoken word dropped, `exclude`
 * keys (already saved, already shown) dropped, the same song twice shown
 * once, ties kept in the catalogue's own order.
 */
export function rankMusic<T>(items: readonly T[], read: (item: T) => MusicCandidate & { key: string }, exclude: ReadonlySet<string> = new Set()): T[] {
  const seen = new Set<string>();
  const kept: Array<{ item: T; fit: number; i: number }> = [];
  items.forEach((item, i) => {
    const c = read(item);
    if (!c.title || exclude.has(c.key) || isSpoken(c)) return;
    const same = `${c.title.toLowerCase().replace(/\s*[([-].*$/, '').trim()}|${(c.artist ?? '').toLowerCase()}`;
    if (seen.has(same)) return;
    seen.add(same);
    kept.push({ item, fit: scoreFit(c), i });
  });
  return kept.sort((a, b) => b.fit - a.fit || a.i - b.i).map((k) => k.item);
}
