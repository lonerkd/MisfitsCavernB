// What one character says across a whole script (BACKLOG 3.58, plans/2026-12-20-dialogue-and-consistency.md, "Dialogue"): their
// speeches in script order, each with the scene it sits in, a count and a share of all the script's dialogue. Pure: the parse in,
// plain rows out, nothing stored.
import { cueName, nameKey } from './character-checks';
import type { ScriptLine, Scene } from './types';

export interface Speech {
  /** The editor's line index of the first line of the speech (the jump target). */
  line: number;
  /** 0-based index into the script's scenes, or null before the first heading. */
  scene: number | null;
  sceneNumber: string;
  /** The speech, its lines joined with a space (parentheticals left out). */
  text: string;
  words: number;
}

export interface DialogueRead {
  speeches: Speech[];
  words: number;
  /** This character's share of every spoken word in the script, 0 to 100 (whole numbers). */
  share: number;
  scenes: number;
}

const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** Every speaker's speeches, keyed by the comparable form of the name (see `nameKey`). */
function speechesByKey(lines: ScriptLine[], scenes: Scene[]): { all: Map<string, Speech[]>; totalWords: number } {
  const sceneAt = (i: number) => {
    const k = scenes.findIndex((s) => i >= s.startIndex && i <= s.endIndex);
    return k < 0 ? null : k;
  };
  const all = new Map<string, Speech[]>();
  let who: string | null = null;
  let open: Speech | null = null;
  let totalWords = 0;
  for (const line of lines) {
    if (line.type === 'character') {
      who = nameKey(cueName(line)) || null;
      open = null;
    } else if (line.type === 'dialogue' && who) {
      const words = wordCount(line.text);
      totalWords += words;
      if (open) {
        open.text += ` ${line.text.trim()}`;
        open.words += words;
      } else {
        const scene = sceneAt(line.index);
        open = { line: line.index, scene, sceneNumber: scene === null ? '' : scenes[scene].sceneNumber, text: line.text.trim(), words };
        const list = all.get(who) ?? [];
        list.push(open);
        all.set(who, list);
      }
    } else if (line.type === 'slug' || line.type === 'transition' || line.type === 'action') {
      who = null;
      open = null;
    }
  }
  return { all, totalWords };
}

export function dialogueOf(lines: ScriptLine[], scenes: Scene[], name: string): DialogueRead {
  const { all, totalWords } = speechesByKey(lines, scenes);
  const speeches = all.get(nameKey(name)) ?? [];
  const words = speeches.reduce((n, s) => n + s.words, 0);
  return {
    speeches,
    words,
    share: totalWords ? Math.round((words / totalWords) * 100) : 0,
    scenes: new Set(speeches.map((s) => s.scene)).size,
  };
}

/** The names that speak at all, most words first, as the script spells them. */
export function speakers(lines: ScriptLine[], scenes: Scene[]): string[] {
  const { all } = speechesByKey(lines, scenes);
  const spelled = new Map<string, string>();
  for (const l of lines) if (l.type === 'character') { const k = nameKey(cueName(l)); if (k && !spelled.has(k)) spelled.set(k, cueName(l)); }
  return [...all.entries()]
    .map(([k, sp]) => ({ name: spelled.get(k) ?? k, words: sp.reduce((n, s) => n + s.words, 0) }))
    .sort((a, b) => b.words - a.words || a.name.localeCompare(b.name))
    .map((x) => x.name);
}
