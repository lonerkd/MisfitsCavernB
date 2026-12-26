// A paste into the spark field (BACKLOG 3.88, slice 4): a list of links becomes one spark each; anything else is one spark as typed.
// Pure.

export const MAX_SPLIT = 50;

const LINK_LINE = /^https?:\/\/\S+$/i;

/**
 * Splits a paste into sparks. When every non-blank line, trimmed, is one word starting http:// or https://, each such line is a spark
 * (at most 50; `overflow` counts the rest, never silently dropped). Otherwise the whole text is one spark, untrimmed, as typed.
 */
export function splitPaste(text: string): { items: string[]; overflow: number } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { items: [], overflow: 0 };
  if (lines.every((l) => LINK_LINE.test(l))) return { items: lines.slice(0, MAX_SPLIT), overflow: Math.max(0, lines.length - MAX_SPLIT) };
  return { items: [text], overflow: 0 };
}
