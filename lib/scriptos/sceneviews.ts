// The editor's views of its scenes as pure functions: where each heading sits
// in the text, moving a scene, the quick filters, and per-scene counts. The
// editor page passes in its parsed lines and text.

import type { ScriptLine } from './types';
import { cueName, nameKey } from './character-checks';

export type SceneFilter = 'all' | 'int' | 'ext' | 'day' | 'night';

/** The character offset of each scene heading in the text, in order; -1 for one that cannot be found. */
export function scenePositions(headings: ScriptLine[], content: string): number[] {
  const upper = content.toUpperCase();
  let cursor = 0;
  const positions: number[] = [];
  for (const s of headings) {
    const idx = upper.indexOf(s.text.toUpperCase(), cursor);
    if (idx < 0) { positions.push(-1); continue; }
    positions.push(idx);
    cursor = idx + s.text.length;
  }
  return positions;
}

/** Move scene `from` to position `to`; null when there is nothing to do or a heading's place is unknown. */
export function reorderScenes(content: string, positions: number[], from: number, to: number): string | null {
  if (from === to || from < 0 || to < 0) return null;
  if (!positions.length || positions.some((p) => p < 0)) return null;
  if (from >= positions.length || to >= positions.length) return null;
  const preamble = content.substring(0, positions[0]);
  const blocks = positions.map((p, k) => content.substring(p, k + 1 < positions.length ? positions[k + 1] : content.length));
  const [moved] = blocks.splice(from, 1);
  blocks.splice(to, 0, moved);
  return preamble + blocks.join('');
}

export function filterScenes<T extends { text: string }>(headings: T[], filter: SceneFilter): T[] {
  if (filter === 'all') return headings;
  const word = { int: 'INT', ext: 'EXT', day: 'DAY', night: 'NIGHT' }[filter];
  return headings.filter((s) => s.text.toUpperCase().includes(word));
}

/** For each heading: the lines up to the next heading. */
function sceneSlices(lines: ScriptLine[], headings: ScriptLine[]): ScriptLine[][] {
  const at = new Map(lines.map((l, i) => [l.id, i]));
  return headings.map((h, i) => {
    const start = at.get(h.id) ?? -1;
    const next = i + 1 < headings.length ? at.get(headings[i + 1].id) ?? -1 : lines.length;
    return lines.slice(start, next);
  });
}

export function sceneWordCounts(lines: ScriptLine[], headings: ScriptLine[]): number[] {
  return sceneSlices(lines, headings).map((slice) => slice.reduce((sum, l) => sum + l.text.split(/\s+/).filter(Boolean).length, 0));
}

/**
 * For each heading: the distinct names that speak in the scene, as first written.
 * "MAYA", "MAYA (CONT'D)" and "MAYA (V.O.)" are one speaker, not three.
 */
export function sceneCharacters(lines: ScriptLine[], headings: ScriptLine[]): string[][] {
  return sceneSlices(lines, headings).map((slice) => {
    const seen = new Map<string, string>();
    for (const l of slice) {
      if (l.type !== 'character') continue;
      const name = cueName(l);
      const key = nameKey(name);
      if (key && !seen.has(key)) seen.set(key, name);
    }
    return [...seen.values()];
  });
}

/** The index (among `headings`) of the scene the caret line is in; -1 before the first heading. */
export function sceneAtCaret(lines: ScriptLine[], headings: ScriptLine[], caretLine: number): number {
  let last = -1;
  const upTo = Math.min(Math.max(caretLine, 0), lines.length - 1);
  // By id: a heading in the list may be a copy (the editor's list shows headings without their locked number).
  const byId = new Map(headings.map((h, k) => [h.id, k]));
  for (let i = 0; i <= upTo; i++) {
    if (lines[i].type !== 'slug') continue;
    const at = byId.get(lines[i].id) ?? -1;
    if (at !== -1) last = at;
  }
  return last;
}

/**
 * The scene to step to from `current` (0-based, -1 before the first heading):
 * the scene below for 1, above for -1. null when there is none that way, so a
 * keypress at either end does nothing instead of wrapping around the script.
 */
export function stepScene(current: number, count: number, direction: -1 | 1): number | null {
  if (count <= 0) return null;
  // Before the first heading, down is the first scene and up the last one.
  const from = current < 0 ? (direction === 1 ? -1 : count) : current;
  const next = from + direction;
  return next >= 0 && next < count ? next : null;
}

/**
 * The scene number typed into Go to Scene: a whole number inside 1…count, or
 * null. Deliberately strict — "3a" or "1e3" is not scene 3 or scene 1000, and
 * a number outside the script never jumps.
 */
export function sceneNumberFromInput(value: string, count: number): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isSafeInteger(num) && num >= 1 && num <= count ? num : null;
}

export interface Acts { [key: string]: number; act1End: number; act2End: number; act2Start: number; act3Start: number }

/** A three-act split by words: the act breaks fall near 25% and 75% of the script's words (scene numbers, 1-based). */
export function actStructure(wordCounts: number[]): Acts {
  const n = wordCounts.length;
  if (n === 0) return { act1End: 0, act2End: 0, act2Start: 1, act3Start: 1 };
  const total = wordCounts.reduce((a, b) => a + b, 0) || 1;
  const byCount1 = Math.max(1, Math.ceil(n * 0.25));
  const byCount2 = Math.max(byCount1 + 1, Math.ceil(n * 0.75));
  let act1End = byCount1;
  let act2End = byCount2;
  let running = 0;
  for (let i = 0; i < n; i++) {
    running += wordCounts[i];
    const pct = running / total;
    if (pct >= 0.25 && act1End === Math.ceil(n * 0.25)) act1End = i + 1;
    if (pct >= 0.75 && act2End === Math.ceil(n * 0.75)) act2End = i + 1;
  }
  act1End = Math.min(act1End, n - 2);
  act2End = Math.min(act2End, n - 1);
  act2End = Math.max(act2End, act1End + 1);
  return { act1End, act2End, act2Start: act1End + 1, act3Start: act2End + 1 };
}
