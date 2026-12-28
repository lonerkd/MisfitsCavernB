// The script as a search brief: each scene's place, time, people and mood
// become the words a reference search runs on — music, stills, clips, films
// and music videos for that scene, and one brief for the whole script.
//
// What leaves the page is derived, generic words only: mood, place (with
// character names stripped out of it), time of day, how many people speak.
// Character names and dialogue never become search words — a fictional name
// finds nothing, and the script is the writer's. The UI shows the exact
// query on each button, so what is sent is what was seen.

import { parseScript, type ParseContext } from '../scriptos/parser';
import { sceneMood } from '../spotify/moods';
import type { Answers } from '../brief/core';
import { musicQuery, projectSound, type ProjectSound } from './music-search';
import { genreWord, projectLook, type ProjectLook } from './look-search';

export type ReferenceKind = 'music' | 'stills' | 'clips' | 'films' | 'music-videos';
export const REFERENCE_KINDS: ReferenceKind[] = ['music', 'stills', 'clips', 'films', 'music-videos'];
export const REFERENCE_KIND_LABEL: Record<ReferenceKind, string> = {
  music: 'Music', stills: 'Stills', clips: 'Clips', films: 'Films', 'music-videos': 'Music videos',
};

export interface SceneBrief {
  number: number;
  heading: string;
  /** The place as the heading names it, for showing; queries use `placeWords`. */
  location: string;
  timeOfDay: string;
  characters: string[];
  mood: string;
  moodColor: string;
  queries: Record<ReferenceKind, string>;
}

export interface ScriptBrief {
  scenes: SceneBrief[];
  /** The mood most scenes carry, and the places and people that recur. */
  topMood: string | null;
  locations: Array<{ name: string; scenes: number }>;
  characters: Array<{ name: string; scenes: number }>;
  queries: Record<ReferenceKind, string> | null;
  /** What the whole project sounds like: every scene's music search starts from it (lib/references/music-search). */
  sound: ProjectSound;
  /** What the whole project looks like: every scene's stills, clips and films start from it (lib/references/look-search). */
  look: ProjectLook;
}

/** How a mood looks, and the film shelf it lives on. Keyed by lib/spotify/moods names. */
const LOOK: Record<string, { visual: string; genre: string }> = {
  Action: { visual: 'chase motion blur city street', genre: 'action film' },
  Dread: { visual: 'dark corridor shadow doorway', genre: 'horror film' },
  Suspense: { visual: 'window blinds shadow watching', genre: 'thriller film' },
  Grief: { visual: 'rain window empty chair grey light', genre: 'drama film' },
  Romance: { visual: 'golden hour close two faces warm light', genre: 'romance film' },
  Neon: { visual: 'neon night city rain reflection', genre: 'science fiction film' },
  Wonder: { visual: 'vast sky ocean horizon light', genre: 'fantasy film' },
  Comedy: { visual: 'bright street awkward moment daylight', genre: 'comedy film' },
  Night: { visual: 'night street lamplight fog', genre: 'film noir' },
  Dawn: { visual: 'sunrise quiet street soft light', genre: 'drama film' },
  Dusk: { visual: 'sunset rooftop silhouette warm sky', genre: 'drama film' },
  Quiet: { visual: 'minimal room window light stillness', genre: 'drama film' },
};

const STOP = new Set(['the', 'a', 'an', 'of', 'at', 'in', 'on', 'and', 's']);

/** A heading's place as search words: lower-case, no character names, no possessives. */
export function placeWords(location: string, characters: readonly string[] = []): string {
  const names = new Set(characters.flatMap((c) => c.toLowerCase().split(/[^a-z]+/)).filter(Boolean));
  const words = location.toLowerCase().replace(/['’]s\b/g, '').split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w) && !names.has(w));
  return [...new Set(words)].slice(0, 4).join(' ');
}

/** How many people speak, as a picture: the character count drives the frame, never their names. */
export function ensembleWords(count: number): string {
  if (count <= 0) return 'empty place';
  if (count === 1) return 'solo portrait';
  if (count === 2) return 'two people';
  return 'group of people';
}

const timeWord = (timeOfDay: string): string => {
  const t = timeOfDay.toLowerCase();
  if (/night|evening/.test(t)) return 'night';
  if (/dawn|morning|sunrise/.test(t)) return 'dawn';
  if (/dusk|sunset/.test(t)) return 'dusk';
  return '';
};

const tidy = (parts: string[]): string => [...new Set(parts.join(' ').split(/\s+/).filter(Boolean))].join(' ');

function queriesFor(mood: string, sound: ProjectSound, look: ProjectLook, place: string, time: string, people: number): Record<ReferenceKind, string> {
  const shot = LOOK[mood] ?? LOOK.Quiet;
  // The project's genre and look come first, then this scene's mood, place and time: one scene of one film.
  const style = [genreWord(look), ...look.look];
  const visual = shot.visual.split(' ').slice(0, 3).join(' ');
  return {
    // Music is one cue in the project's score: the project's sound, then this mood (never place, time or sound effects, which find songs named after them).
    music: musicQuery(sound, mood),
    stills: tidy([...style, visual, place, time, ensembleWords(people), 'film still']),
    clips: tidy([...style, visual, place, time, 'film scene']),
    // A film reference is a film like this project, not like this one scene's mood.
    films: tidy([look.genre ?? shot.genre, ...look.look, place || visual]),
    'music-videos': tidy([visual, ...look.look, place, time, 'music video']),
  };
}

/**
 * Read a script into its reference brief. An empty or sceneless script briefs
 * nothing. `answers` are the project's brief answers (genre, tone, era,
 * music): with them every scene's music search starts from the project.
 */
export function scriptBrief(text: string, context?: ParseContext, answers?: Answers | null): ScriptBrief {
  const parsed = parseScript(text ?? '', 'screenplay', undefined, context ? { context } : undefined);
  // Every name the script speaks with, so a place like "MAYA'S KITCHEN" is
  // stripped even in a scene where Maya never speaks.
  const allCharacters = [...new Set(parsed.scenes.flatMap((sc) => sc.characters))];
  const read = parsed.scenes.map((sc) => {
    const body = parsed.lines.slice(sc.startIndex + 1, sc.endIndex + 1).map((l) => l.text).join('\n');
    return { sc, mood: sceneMood(body, sc.timeOfDay) };
  });
  const moodCount = new Map<string, number>();
  for (const r of read) moodCount.set(r.mood.mood, (moodCount.get(r.mood.mood) ?? 0) + 1);
  const firstMood = [...moodCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
  const sound = projectSound(answers, firstMood);
  const look = projectLook(answers, firstMood ? (LOOK[firstMood] ?? LOOK.Quiet).genre : null);
  const scenes: SceneBrief[] = read.map(({ sc, mood }, i) => {
    const place = placeWords(sc.location ?? '', allCharacters);
    return {
      number: i + 1,
      heading: sc.heading,
      location: sc.location ?? '',
      timeOfDay: sc.timeOfDay ?? '',
      characters: sc.characters,
      mood: mood.mood,
      moodColor: mood.color,
      queries: queriesFor(mood.mood, sound, look, place, timeWord(sc.timeOfDay ?? ''), sc.characters.length),
    };
  });

  const count = (values: string[]) => {
    const map = new Map<string, number>();
    for (const v of values) if (v) map.set(v, (map.get(v) ?? 0) + 1);
    return [...map.entries()].map(([name, n]) => ({ name, scenes: n }))
      .sort((a, b) => b.scenes - a.scenes || a.name.localeCompare(b.name));
  };
  const moods = count(scenes.map((s) => s.mood));
  const locations = count(scenes.map((s) => s.location.trim())).slice(0, 6);
  const characters = count(scenes.flatMap((s) => s.characters)).slice(0, 8);
  const topMood = moods[0]?.name ?? null;

  let queries: Record<ReferenceKind, string> | null = null;
  if (topMood && scenes.length) {
    const lead = scenes.find((s) => s.mood === topMood) ?? scenes[0];
    const place = placeWords(locations[0]?.name ?? '', characters.map((c) => c.name));
    queries = queriesFor(topMood, sound, look, place, timeWord(lead.timeOfDay), Math.min(3, characters.length));
  }
  return { scenes, topMood, locations, characters, queries, sound, look };
}
