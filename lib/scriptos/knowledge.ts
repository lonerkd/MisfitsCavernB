// What a script knows about itself, gathered from how it was read (BACKLOG 3.21 "the reader keeps more"). Pure:
// the parse result in, a plain summary out. Nothing here is guessed from the story; every figure comes from
// something the script wrote: a language on a cue, a year or a layer tag in a heading, the places it names.

import type { ParseResult } from './types';
import { languagesIn } from './languages';
import { headingParts } from './heading';
import { KNOWLEDGE } from './parser';
import { translationWorkload } from './translation-workload';

export interface LanguageUse {
  language: string;
  speeches: number;
  words: number;
  /** Of `speeches`, how many carry no tag of their own: the same speaker kept speaking the language they were tagged with earlier in the scene. */
  carriedSpeeches: number;
  /** 1-based scene numbers (position in the script) where it is spoken. */
  scenes: number[];
  speakers: string[];
}

export interface ScriptKnowledge {
  /** Languages the script tags, most spoken first. Speeches with no tag are counted separately (the script's own language). */
  languages: LanguageUse[];
  untaggedSpeeches: number;
  /** For each language the script is in or tags: the dialogue and action words that would need translating into it (`translationWorkload`). Only when the script tags another language, since otherwise there is nothing to tell. */
  translation: Array<{ target: string; toTranslate: number }>;
  /** Who speaks what: the characters that speak any tagged language. */
  speakerLanguages: Array<{ name: string; languages: string[] }>;
  /** Years the headings name and how many scenes are set in each, in order. */
  eras: Array<{ year: number; scenes: number }>;
  /** Layers of a story told in layers ("PART ONE"), with the scenes in each. */
  frames: Array<{ frame: string; scenes: number[] }>;
  /** Places by how many scenes are set there, then by how many distinct qualifiers (cities, rooms) they have. */
  places: Array<{ place: string; scenes: number; qualifiers: string[] }>;
  /** How many times the story jumps back in time between two dated scenes. */
  timeJumpsBack: number;
  /**
   * What this script writes that the reader does not know (the gaps, so a new script shows what is missing instead of
   * someone guessing): the bracketed words on cues that are neither a known extension nor a language, and the last
   * part of each heading with what the reader made of it (the place, or a "when" it set aside).
   */
  vocabulary: {
    cueTags: Array<{ tag: string; count: number }>;
    headingTails: Array<{ tail: string; count: number; treatedAs: 'place' | 'when' }>;
  };
}

const wordCount = (s: string) => (s.trim().match(/\S+/g) ?? []).length;

export function scriptKnowledge(read: Pick<ParseResult, 'lines' | 'scenes'>): ScriptKnowledge {
  const byLang = new Map<string, { speeches: number; carried: number; words: number; scenes: Set<number>; speakers: Set<string> }>();
  const speakerLangs = new Map<string, Set<string>>();
  let untagged = 0;

  read.scenes.forEach((scene, si) => {
    let cue: { name: string; languages: string[]; words: number } | null = null;
    // A speaker tagged with a language keeps it for the rest of the scene until a later cue of theirs is tagged
    // otherwise (scripts tag the first cue of a conversation and no more). A new scene starts fresh.
    const carry = new Map<string, string[]>();
    const close = () => {
      if (!cue) return;
      const carried = cue.languages.length === 0 ? carry.get(cue.name) : undefined;
      if (cue.languages.length > 0) carry.set(cue.name, [...cue.languages]);
      const spoken = carried ?? cue.languages;
      if (spoken.length === 0) untagged += 1;
      for (const language of spoken) {
        const u = byLang.get(language) ?? { speeches: 0, carried: 0, words: 0, scenes: new Set<number>(), speakers: new Set<string>() };
        u.speeches += 1; if (carried) u.carried += 1; u.words += cue.words; u.scenes.add(si + 1); u.speakers.add(cue.name);
        byLang.set(language, u);
        const set = speakerLangs.get(cue.name) ?? new Set<string>();
        set.add(language);
        speakerLangs.set(cue.name, set);
      }
      cue = null;
    };
    for (let i = scene.startIndex; i <= scene.endIndex && i < read.lines.length; i++) {
      const l = read.lines[i];
      if (l.type === 'character') {
        close();
        cue = { name: String(l.meta?.characterName ?? l.text).trim(), languages: languagesIn(l.text), words: 0 };
      } else if (l.type === 'dialogue' && typeof l.meta?.speakerTag === 'string') {
        // A `NAME (Language): speech` line of a podcast, video or game script is a cue and its speech in one.
        close();
        cue = { name: String(l.meta.characterName ?? '').trim(), languages: languagesIn(l.meta.speakerTag), words: wordCount(String(l.meta.speech ?? '')) };
      } else if (cue && l.type === 'parenthetical') {
        for (const lang of languagesIn(l.text)) if (!cue.languages.includes(lang)) cue.languages.push(lang);
      } else if (cue && l.type === 'dialogue') {
        cue.words += wordCount(l.text);
      } else if (cue && l.type !== 'empty') {
        close();
      }
    }
    close();
  });

  const languages = [...byLang].map(([language, u]) => ({ language, speeches: u.speeches, carriedSpeeches: u.carried, words: u.words, scenes: [...u.scenes].sort((a, b) => a - b), speakers: [...u.speakers].sort() }))
    .sort((a, b) => b.speeches - a.speeches || a.language.localeCompare(b.language));

  const eraCount = new Map<number, number>();
  const frames = new Map<string, number[]>();
  const places = new Map<string, { scenes: number; qualifiers: Set<string> }>();
  let timeJumpsBack = 0;
  let lastYear: number | null = null;
  read.scenes.forEach((scene, si) => {
    for (const y of scene.years ?? []) eraCount.set(y, (eraCount.get(y) ?? 0) + 1);
    if (scene.frame) frames.set(scene.frame, [...(frames.get(scene.frame) ?? []), si + 1]);
    const [place, ...qualifiers] = scene.location.split(' - ');
    if (place) {
      const p = places.get(place) ?? { scenes: 0, qualifiers: new Set<string>() };
      p.scenes += 1; qualifiers.forEach((q) => p.qualifiers.add(q));
      places.set(place, p);
    }
    const year = scene.years?.[0];
    if (year !== undefined) {
      if (lastYear !== null && year < lastYear) timeJumpsBack += 1;
      lastYear = year;
    }
  });

  // The gaps: bracketed words on cues nothing recognised, and how each heading ends.
  const cueTags = new Map<string, number>();
  for (const l of read.lines) {
    if (l.type !== 'character') continue;
    const known = new Set(languagesIn(l.text).map((x) => x.toLowerCase()));
    for (const m of l.text.matchAll(/\(([^)]*)\)/g)) {
      for (const raw of m[1].split(/[,;]/)) {
        const tag = raw.trim().toLowerCase();
        if (!tag || KNOWLEDGE.EXTENSIONS.has(tag.toUpperCase()) || KNOWLEDGE.EXTENSIONS.has(`(${tag.toUpperCase()})`) || /^(cont'?d|contd|more|cont)\.?$/.test(tag)) continue;
        if (languagesIn(`(${tag})`).length || known.has(tag)) continue;
        cueTags.set(tag, (cueTags.get(tag) ?? 0) + 1);
      }
    }
  }
  const tails = new Map<string, { count: number; treatedAs: 'place' | 'when' }>();
  for (const scene of read.scenes) {
    const body = scene.heading.replace(/^\s*(\d+[A-Z]?\.?\s+)?(INTERIOR|EXTERIOR|INT\.?\/EXT\.?|EXT\.?\/INT\.?|INT|EXT|EST|I\/E|E\/I)\b\.?\s*/i, '');
    const parts = headingParts(body);
    const tail = (parts[parts.length - 1] ?? '').toUpperCase();
    if (!tail || parts.length < 2) continue;
    const treatedAs = scene.location.toUpperCase().split(' - ').includes(tail) ? 'place' : 'when';
    const t = tails.get(tail) ?? { count: 0, treatedAs };
    t.count += 1;
    tails.set(tail, t);
  }
  const top = <T,>(entries: T[], key: (t: T) => number, n = 30) => entries.sort((a, b) => key(b) - key(a)).slice(0, n);

  return {
    languages,
    untaggedSpeeches: untagged,
    translation: languages.length === 0 ? [] : [...new Set(['English', ...languages.map((l) => l.language)])].map((target) => ({ target, toTranslate: translationWorkload(read, target).toTranslate })),
    speakerLanguages: [...speakerLangs].map(([name, set]) => ({ name, languages: [...set] })).sort((a, b) => a.name.localeCompare(b.name)),
    eras: [...eraCount].map(([year, scenes]) => ({ year, scenes })).sort((a, b) => a.year - b.year),
    frames: [...frames].map(([frame, scenes]) => ({ frame, scenes })),
    places: [...places].map(([place, p]) => ({ place, scenes: p.scenes, qualifiers: [...p.qualifiers].sort() }))
      .sort((a, b) => b.scenes - a.scenes || b.qualifiers.length - a.qualifiers.length || a.place.localeCompare(b.place)),
    timeJumpsBack,
    vocabulary: {
      cueTags: top([...cueTags].map(([tag, count]) => ({ tag, count })), (x) => x.count),
      headingTails: top([...tails].map(([tail, t]) => ({ tail, ...t })), (x) => x.count),
    },
  };
}
