// Two characters side by side (4.8): what the script says about each (lines, words, scenes, when they appear) and what they share.
// Pure: the view hands over the parse.
import { analyzeCharacters, type CharacterStats } from '@/lib/scriptos/characters';
import { relationships } from '@/lib/scriptos/relationships';
import type { ScriptLine, Scene } from '@/lib/scriptos/types';

export interface CompareSide {
  name: string;
  lines: number;
  words: number;
  scenes: number;
  /** Share of all dialogue, as a whole percentage. */
  share: number;
  avgWords: number;
  first: number | null;
  last: number | null;
}

export interface Comparison {
  a: CompareSide;
  b: CompareSide;
  /** Scene numbers (1-based) both speak in. */
  sharedScenes: number[];
  /** Turns and shared scenes between the two, from the relationship map. */
  turns: number;
  strength: number;
}

const side = (name: string, st: CharacterStats | undefined): CompareSide => ({
  name,
  lines: st?.dialogueLines ?? 0,
  words: st?.dialogueWords ?? 0,
  scenes: st?.scenesIn.length ?? 0,
  share: Math.round(st?.dialoguePercentage ?? 0),
  avgWords: Math.round((st?.avgWordsPerLine ?? 0) * 10) / 10,
  first: st && st.scenesIn.length ? Math.min(...st.scenesIn) + 1 : null,
  last: st && st.scenesIn.length ? Math.max(...st.scenesIn) + 1 : null,
});

export function compareCharacters(lines: ScriptLine[], scenes: Scene[], a: string, b: string, opts: { rejectedNames?: readonly string[] } = {}): Comparison {
  const stats = new Map(analyzeCharacters(lines, scenes).map((c) => [c.name.toUpperCase(), c]));
  const sa = stats.get(a.toUpperCase());
  const sb = stats.get(b.toUpperCase());
  const inB = new Set(sb?.scenesIn ?? []);
  const sharedScenes = (sa?.scenesIn ?? []).filter((i) => inB.has(i)).map((i) => i + 1).sort((x, y) => x - y);
  const pair = relationships(lines, scenes, opts).find((p) => (p.a.toUpperCase() === a.toUpperCase() && p.b.toUpperCase() === b.toUpperCase()) || (p.a.toUpperCase() === b.toUpperCase() && p.b.toUpperCase() === a.toUpperCase()));
  return { a: side(a, sa), b: side(b, sb), sharedScenes, turns: pair?.turns ?? 0, strength: pair?.strength ?? 0 };
}
