import { parseScript, type ParseContext } from './parser';
import { analyzeCharacters, type CharacterStats } from './characters';
import { validateScript, type LintIssue } from './validator';
import type { ScriptLine, Scene } from './types';
import type { ScriptFormat } from '@/lib/formats/script-formats';

/** What the editor reads off a script's text: its lines, scenes, who speaks how much, and what looks wrong. */
export interface ScriptReading {
  lines: ScriptLine[];
  parsedScenes: Scene[];
  charStats: CharacterStats[];
  lintIssues: LintIssue[];
}

export const EMPTY_READING: ScriptReading = { lines: [], parsedScenes: [], charStats: [], lintIssues: [] };

/**
 * Past this many characters (about 50 pages) a reading takes long enough to be felt on every keystroke (a 220-page script
 * read in about 300 ms on the main thread, Dec 19 2026), so the editor reads it off the main thread instead.
 */
export const READ_OFF_THREAD_CHARS = 60_000;

/** Reads a script. Pure, so the editor runs it in place for a short script and in a worker for a long one. */
export function readScript(source: string, format: ScriptFormat, context?: ParseContext): ScriptReading {
  if (!source) return EMPTY_READING;
  const result = parseScript(source, format, undefined, { context });
  return {
    lines: result.lines,
    parsedScenes: result.scenes,
    charStats: analyzeCharacters(result.lines, result.scenes),
    lintIssues: validateScript(result.lines, result.scenes, result.characters),
  };
}
