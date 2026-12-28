// Picture, video and link search words from the project outward, and the
// results ranked for what they are (owner, 2026-12-28: search "searches off
// of each scene like its a new film", results are not filtered, repeat
// searches do not change). The music side is lib/references/music-search.
//
// A scene is one scene of one project: its stills, clips and films start
// from the project's genre, tone and era (the brief), and only then take the
// scene's own mood, place and time. A comedy scene in a thriller looks for a
// thriller's scene. Results drop what is not a reference (reactions, reviews,
// podcasts, tutorials) and what the project already holds or this search has
// already shown.
//
// Pure: lib/references/script-brief.ts, the reference routes and Find call it.

import type { Answers, BriefValue } from '../brief/core';

export interface ProjectLook {
  /** The film shelf the whole project lives on ("thriller film"); null when the brief and script say nothing. */
  genre: string | null;
  /** How it looks, from the brief's tone and era ("low key", "period"), most telling first. */
  look: string[];
}

/** The brief's genre ids (brief_questions `genre`) as the shelf a film is found on. */
const GENRE_FILM: Record<string, string> = {
  drama: 'drama film', comedy: 'comedy film', thriller: 'thriller film', horror: 'horror film', action: 'action film',
  scifi: 'science fiction film', fantasy: 'fantasy film', romance: 'romance film', crime: 'crime film',
  mystery: 'mystery film', musical: 'musical film', family: 'family film', experimental: 'experimental film',
};

/** The brief's tone ids (brief_questions `tone`) as how a frame looks. */
const TONE_LOOK: Record<string, string> = {
  grounded: 'naturalistic', heightened: 'stylized', dark: 'low key', light: 'bright', satirical: 'colorful', dreamlike: 'dreamy',
};

/** The brief's era ids (brief_questions `era`); today says nothing. */
const ERA_LOOK: Record<string, string> = { period: 'period', future: 'futuristic', invented: 'fantasy world' };

const ids = (v: BriefValue | undefined): string[] =>
  typeof v === 'string' ? [v] : Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

/**
 * What the project looks like: its genre shelf from the brief (or, with no
 * genre answered, `fallbackGenre`, the shelf of the mood most of the script
 * carries), and look words from its tone and era.
 */
export function projectLook(answers: Answers | null | undefined, fallbackGenre: string | null = null): ProjectLook {
  const a = answers ?? {};
  const genre = ids(a.genre).map((g) => GENRE_FILM[g]).find(Boolean) ?? fallbackGenre;
  const look: string[] = [];
  for (const id of ids(a.era)) if (ERA_LOOK[id]) look.push(ERA_LOOK[id]);
  for (const id of ids(a.tone)) if (TONE_LOOK[id]) look.push(TONE_LOOK[id]);
  return { genre, look: [...new Set(look)].slice(0, 3) };
}

/** The genre's first word ("thriller film" → "thriller"), for queries that are not about whole films. */
export const genreWord = (look: ProjectLook): string => (look.genre ?? '').split(' ')[0] ?? '';

export type LinkKind = 'images' | 'stills' | 'clips' | 'films' | 'music-videos' | 'wiki' | 'books' | 'art';

/** Never a reference, whatever the kind: commentary about a work rather than the work. */
const COMMENTARY = /\b(reacts?|reaction|reviews?|explained|ending explained|breakdown of|podcasts?|interviews?|tier list|top \d+|ranking|ranked|unboxing|tutorials?|how to|asmr|livestream|stream highlights|vlogs?|let'?s play|gameplay|walkthrough|shorts?)\b/i;
/** Not what a scene's moving references are: trailers and teasers sell a film, they do not show a scene. */
const PROMO = /\b(trailers?|teasers?|promo|tv spot|behind the scenes|bts|making of)\b/i;
/** Pictures that are not frames: logos, diagrams, maps, text. */
const NOT_A_FRAME = /\b(logos?|icons?|diagrams?|charts?|maps?|signatures?|coat of arms|flags?|svg|screenshots?|infographic|clipart|clip art)\b/i;

/** True when a result is not a reference of its kind. */
export function offKind(kind: LinkKind, title: string): boolean {
  if (kind === 'wiki' || kind === 'books') return false;
  if (kind === 'images' || kind === 'stills' || kind === 'art') return NOT_A_FRAME.test(title);
  if (COMMENTARY.test(title)) return true;
  return kind === 'clips' && PROMO.test(title);
}

/** How well a result fits its kind: higher first. */
export function kindFit(kind: LinkKind, title: string): number {
  if (kind === 'music-videos') return /\bofficial (music )?video\b/i.test(title) ? 2 : /\bmusic video\b/i.test(title) ? 1 : 0;
  if (kind === 'clips') return /\b(scene|clip|sequence|opening|shot)\b/i.test(title) ? 1 : 0;
  if (kind === 'films') return PROMO.test(title) ? -1 : 0;
  return 0;
}

/**
 * The results worth showing, best fit first: off-kind results dropped, the
 * `exclude` keys (the project's own links, what this search already showed)
 * dropped, the same address twice shown once, ties in the source's order.
 */
export function rankReferences<T>(kind: LinkKind, items: readonly T[], read: (item: T) => { key: string; title: string }, exclude: ReadonlySet<string> = new Set()): T[] {
  const seen = new Set<string>();
  const kept: Array<{ item: T; fit: number; i: number }> = [];
  items.forEach((item, i) => {
    const { key, title } = read(item);
    if (!key || seen.has(key) || exclude.has(key) || offKind(kind, title)) return;
    seen.add(key);
    kept.push({ item, fit: kindFit(kind, title), i });
  });
  return kept.sort((a, b) => b.fit - a.fit || a.i - b.i).map((k) => k.item);
}
