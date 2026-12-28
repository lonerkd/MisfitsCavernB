// Music search words, built from the project outward (owner, 2026-12-28:
// "it searches off of each scene like its a new film"). A scene's music is
// one cue in one score, so every query starts from what the whole project is
// (its genre, tone and era from the brief, the mood most of its script
// carries, and how it means to use music) and only then narrows by the
// scene's own mood.
//
// The words describe music, never the film: a comedy scene asks for
// "whimsical playful pizzicato", not "comedy", because a catalogue reads
// "comedy" as stand-up albums. Each scene has several phrasings, so asking
// again tries the next one instead of the same words.
//
// Pure: lib/references/script-brief.ts and the Sound room call it.

import type { Answers, BriefValue } from '../brief/core';

export type MusicUse = 'score' | 'licensed' | 'library';

export interface ProjectSound {
  /** Score-style words from the brief's genre, tone and era, most telling first. */
  style: string[];
  /** How the project means to use music (the brief's `music` answer); a score when unsaid. */
  use: MusicUse;
  /** The mood most of the script carries (lib/spotify/moods names). */
  topMood: string | null;
}

/** Each mood as music, in two phrasings. Keyed by lib/spotify/moods names. */
const MOOD_MUSIC: Record<string, [string, string]> = {
  Action: ['driving percussion', 'pulsing orchestral'],
  Dread: ['dark ambient drones', 'eerie strings'],
  Suspense: ['tense pulsing strings', 'suspense ostinato'],
  Grief: ['melancholy strings', 'sad piano'],
  Romance: ['romantic strings', 'tender piano'],
  Neon: ['synthwave', 'retro synth'],
  Wonder: ['ethereal choir', 'soaring orchestral'],
  Comedy: ['whimsical playful pizzicato', 'quirky woodwinds'],
  Night: ['nocturnal ambient', 'late night piano'],
  Dawn: ['hopeful piano', 'gentle morning strings'],
  Dusk: ['wistful ambient', 'warm melancholy guitar'],
  Quiet: ['minimal ambient piano', 'sparse atmospheric'],
};

/** The brief's genre ids (brief_questions `genre`) as score words. None of them names a film genre a catalogue would misread. */
const GENRE_STYLE: Record<string, string> = {
  drama: 'emotional',
  comedy: 'whimsical',
  thriller: 'tense',
  horror: 'eerie',
  action: 'epic',
  scifi: 'electronic',
  fantasy: 'orchestral',
  romance: 'romantic',
  crime: 'noir jazz',
  mystery: 'mysterious',
  musical: 'broadway',
  family: 'warm orchestral',
  experimental: 'experimental',
};

/** The brief's tone ids (brief_questions `tone`). */
const TONE_STYLE: Record<string, string> = {
  grounded: 'understated',
  heightened: 'bold',
  dark: 'dark',
  light: 'light',
  satirical: 'quirky',
  dreamlike: 'dreamy',
};

/** The brief's era ids (brief_questions `era`); today says nothing. */
const ERA_STYLE: Record<string, string> = {
  period: 'period',
  future: 'futuristic',
  invented: 'mythic',
};

/** How each use of music is asked for, in turn. */
const SUFFIX: Record<MusicUse, string[]> = {
  score: ['film score', 'original score', 'soundtrack instrumental'],
  licensed: ['soundtrack', 'film soundtrack', 'motion picture soundtrack'],
  library: ['cinematic instrumental', 'instrumental', 'production music'],
};

const ids = (v: BriefValue | undefined): string[] =>
  typeof v === 'string' ? [v] : Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

/** What the project sounds like, from its brief answers and the mood most of its script carries. */
export function projectSound(answers: Answers | null | undefined, topMood: string | null = null): ProjectSound {
  const a = answers ?? {};
  const style: string[] = [];
  for (const id of ids(a.tone)) if (TONE_STYLE[id]) style.push(TONE_STYLE[id]);
  for (const id of ids(a.genre)) if (GENRE_STYLE[id]) style.push(GENRE_STYLE[id]);
  for (const id of ids(a.era)) if (ERA_STYLE[id]) style.push(ERA_STYLE[id]);
  const use = ids(a.music)[0];
  return {
    style: [...new Set(style)].slice(0, 4),
    use: use === 'licensed' || use === 'library' ? use : 'score',
    topMood: topMood && MOOD_MUSIC[topMood] ? topMood : null,
  };
}

const tidy = (parts: Array<string | undefined>): string =>
  [...new Set(parts.filter(Boolean).join(' ').split(/\s+/).filter(Boolean))].slice(0, 7).join(' ');

/**
 * Every phrasing of the music search for one scene, best first: the scene's
 * mood (or the project's when the scene has none) with the project's style,
 * then without it, then the project's own mood as the anchor. Unique, short.
 */
export function musicQueries(sound: ProjectSound, sceneMood?: string | null): string[] {
  const mood = sceneMood && MOOD_MUSIC[sceneMood] ? sceneMood : sound.topMood ?? 'Quiet';
  const [m0, m1] = MOOD_MUSIC[mood];
  // A style word the mood already says ("dark" beside "dark ambient drones") gives way to the next one.
  const said = new Set(m0.split(' '));
  const [s0, s1, s2] = sound.style.filter((w) => !w.split(' ').every((x) => said.has(x)));
  const [x0, x1, x2] = SUFFIX[sound.use];
  const anchor = sound.topMood && sound.topMood !== mood ? MOOD_MUSIC[sound.topMood][0].split(' ')[0] : undefined;
  const out = [
    tidy([m0, s0, x0]),
    tidy([m1, s1 ?? s0, x1]),
    tidy([s0, anchor, m0, x2]),
    tidy([m0, x1]),
    tidy([m1, s2 ?? s1 ?? s0, x0]),
    tidy([m1, x2]),
  ];
  return [...new Set(out)];
}

/** The music search for one scene on its `attempt`-th asking (0 is the first); asking again moves to the next phrasing. */
export function musicQuery(sound: ProjectSound, sceneMood?: string | null, attempt = 0): string {
  const all = musicQueries(sound, sceneMood);
  return all[((attempt % all.length) + all.length) % all.length];
}
