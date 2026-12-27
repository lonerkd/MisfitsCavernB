// How much of a script would need translating into one language (BACKLOG 3.21 / 4.3). Pure: the parse result in, a plain
// count out. Only dialogue and action are translated (never headings, cues or transitions: element types stay as they are);
// speech already tagged with the target language (or carried on from an earlier tag in the scene, as `scriptKnowledge`
// reads it) is not counted as work. Words are whitespace-separated runs, the same count `scriptKnowledge` uses.

import type { ParseResult } from './types';
import { languagesIn } from './languages';

export interface TranslationWorkload {
  target: string;
  /** What untagged speech and every action line is taken to be written in. */
  sourceLanguage: string;
  /** Dialogue plus action words in the whole script. */
  totalWords: number;
  /** Of those, the words to translate into `target`. */
  toTranslate: number;
  /** Dialogue words already spoken in `target`. */
  alreadyInTarget: number;
  /** Scenes with something to translate, in script order (1-based). */
  scenes: Array<{ scene: number; heading: string; toTranslate: number }>;
}

const wordCount = (s: string) => (s.trim().match(/\S+/g) ?? []).length;

export function translationWorkload(
  read: Pick<ParseResult, 'lines' | 'scenes'>,
  target: string,
  sourceLanguage = 'English',
): TranslationWorkload {
  const want = target.trim().toLowerCase();
  const home = sourceLanguage.trim().toLowerCase();
  let totalWords = 0;
  let toTranslate = 0;
  let alreadyInTarget = 0;
  const scenes: TranslationWorkload['scenes'] = [];

  read.scenes.forEach((scene, si) => {
    let sceneWork = 0;
    const carry = new Map<string, string[]>();
    let cue: { name: string; languages: string[]; words: number } | null = null;
    const close = () => {
      if (!cue) return;
      const spoken = cue.languages.length > 0 ? cue.languages : (carry.get(cue.name) ?? []);
      if (cue.languages.length > 0) carry.set(cue.name, [...cue.languages]);
      const inTarget = spoken.some((l) => l.toLowerCase() === want) || (spoken.length === 0 && home === want);
      totalWords += cue.words;
      if (inTarget) alreadyInTarget += cue.words;
      else { toTranslate += cue.words; sceneWork += cue.words; }
      cue = null;
    };
    for (let i = scene.startIndex; i <= scene.endIndex && i < read.lines.length; i++) {
      const l = read.lines[i];
      if (l.type === 'character') {
        close();
        cue = { name: String(l.meta?.characterName ?? l.text).trim(), languages: languagesIn(l.text), words: 0 };
      } else if (cue && l.type === 'parenthetical') {
        for (const lang of languagesIn(l.text)) if (!cue.languages.includes(lang)) cue.languages.push(lang);
      } else if (cue && l.type === 'dialogue') {
        cue.words += wordCount(l.text);
      } else if (l.type === 'action') {
        close();
        const w = wordCount(l.text);
        totalWords += w;
        if (home !== want) { toTranslate += w; sceneWork += w; }
      } else if (cue && l.type !== 'empty') {
        close();
      }
    }
    close();
    if (sceneWork > 0) scenes.push({ scene: si + 1, heading: scene.heading, toTranslate: sceneWork });
  });

  return { target, sourceLanguage, totalWords, toTranslate, alreadyInTarget, scenes };
}
