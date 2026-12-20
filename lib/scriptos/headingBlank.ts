/**
 * A scene heading needs a blank line before it, or the reader takes it for part of the speech or action above. When a person types
 * "INT." or "EXT." (or EST, INT./EXT., I/E) at the start of a line that sits directly under text, a blank line goes in before it,
 * as a screenwriting app does. Only the keystroke that completes the prefix triggers it, so editing or pasting never rewrites text.
 */
const PREFIX = /^(?:int|ext|est|int\.?\/ext|ext\.?\/int|i\/e)[. ]$/i;

export function blankBeforeHeading(before: string, after: string, caret: number): { next: string; caret: number } | null {
  if (after.length !== before.length + 1 || caret < 2 || after.slice(0, caret - 1) + after.slice(caret) !== before) return null;
  const lineStart = after.lastIndexOf('\n', caret - 1) + 1;
  if (lineStart === 0) return null;
  if (!PREFIX.test(after.slice(lineStart, caret))) return null;
  const prevStart = after.lastIndexOf('\n', lineStart - 2) + 1;
  if (after.slice(prevStart, lineStart - 1).trim() === '') return null;
  return { next: `${after.slice(0, lineStart)}\n${after.slice(lineStart)}`, caret: caret + 1 };
}
