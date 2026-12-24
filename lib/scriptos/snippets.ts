// Snippet expansion (wishlist 4.7): a stash item with a trigger word expands in place. The writer types `;` and the word
// right before the caret, then Tab; the `;word` is replaced by the snippet and the caret lands after it. The semicolon
// keeps Tab's everyday job (the next element) for every other word: a trigger never fires by accident. Pure: the editor
// supplies the text, the caret and the stash.

/** The shape a trigger must have (the database checks the same): one short lowercase word. */
export const TRIGGER_RE = /^[a-z0-9][a-z0-9_-]{0,23}$/;

/** What the writer typed, as a trigger: trimmed, lowercased, a leading `;` dropped; null when it cannot be one. */
export function normalizeTrigger(raw: string): string | null {
  const t = raw.trim().replace(/^;\s*/, '').toLowerCase();
  return TRIGGER_RE.test(t) ? t : null;
}

export interface Snippet { trigger: string | null; text: string }

/**
 * The `;word` that ends just before `caret`, if `word` names a snippet. It must start a line or follow white space, so
 * `a;b` in the middle of a word is left alone.
 */
export function snippetAt(content: string, caret: number, snippets: readonly Snippet[]): { start: number; snippet: Snippet } | null {
  const before = content.slice(Math.max(0, caret - 26), caret);
  const m = /(^|\s);([a-z0-9][a-z0-9_-]{0,23})$/i.exec(before);
  if (!m) return null;
  if (m.index === 0 && m[1] === '' && caret - before.length > 0) {
    // The window starts mid-text: the `;` must still follow white space or the start of the script.
    const prev = content[caret - before.length - 1];
    if (prev !== undefined && !/\s/.test(prev)) return null;
  }
  const word = m[2].toLowerCase();
  const snippet = snippets.find((s) => s.trigger === word);
  if (!snippet) return null;
  return { start: caret - word.length - 1, snippet };
}

/** What a macro can read where the snippet lands. */
export interface MacroContext { title?: string; scene?: string; now?: Date }

const two = (n: number) => String(n).padStart(2, '0');

/**
 * A snippet's macros, filled in: `{date}` (2026-12-06), `{time}` (14:05), `{title}` (the script), `{scene}` (the heading the
 * caret is under, without its number) and `{cursor}`, which is not text: the caret lands there. An unknown `{word}` or a
 * macro with nothing to read is left as typed, so a snippet that only looks like a macro is never damaged. Returns the
 * text and the offset of `{cursor}` (the first one; any other is dropped), or null when there is none.
 */
export function fillMacros(text: string, ctx: MacroContext = {}): { text: string; cursor: number | null } {
  const now = ctx.now ?? new Date();
  const values: Record<string, string | undefined> = {
    date: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`,
    time: `${two(now.getHours())}:${two(now.getMinutes())}`,
    title: ctx.title?.trim() || undefined,
    scene: ctx.scene?.trim() || undefined,
  };
  let out = '';
  let cursor: number | null = null;
  let last = 0;
  for (const m of text.matchAll(/\{(date|time|title|scene|cursor)\}/g)) {
    out += text.slice(last, m.index);
    last = m.index + m[0].length;
    if (m[1] === 'cursor') { cursor ??= out.length; continue; }
    out += values[m[1]] ?? m[0];
  }
  return { text: out + text.slice(last), cursor };
}

/** The text with the `;word` before the caret replaced by its snippet (macros filled), and where the caret goes; null when nothing expands. */
export function expandSnippet(content: string, caret: number, snippets: readonly Snippet[], ctx?: MacroContext): { next: string; caret: number; trigger: string } | null {
  const hit = snippetAt(content, caret, snippets);
  if (!hit) return null;
  const filled = fillMacros(hit.snippet.text, ctx);
  const next = content.slice(0, hit.start) + filled.text + content.slice(caret);
  return { next, caret: hit.start + (filled.cursor ?? filled.text.length), trigger: hit.snippet.trigger! };
}

/** The same expansion as a replacement: swap `from..to` for `insert`, the caret `at` characters into it (several carets at once). */
export function expansionAt(content: string, caret: number, snippets: readonly Snippet[], ctx?: MacroContext): { from: number; to: number; insert: string; at: number } | null {
  const hit = snippetAt(content, caret, snippets);
  if (!hit) return null;
  const filled = fillMacros(hit.snippet.text, ctx);
  return { from: hit.start, to: caret, insert: filled.text, at: filled.cursor ?? filled.text.length };
}

/**
 * The list under the caret once `;` is typed: every trigger that starts with what follows it, as `;word`. `start..end` is
 * the `;word` being typed, so accepting one replaces exactly that. Same word-start rule as `snippetAt`.
 */
export function triggerSuggestions(content: string, caret: number, snippets: readonly Snippet[]): { items: string[]; start: number; end: number } | null {
  const m = /(^|\s);([a-z0-9_-]{0,24})$/i.exec(content.slice(Math.max(0, caret - 27), caret));
  if (!m) return null;
  const start = caret - m[2].length - 1;
  if (start > 0 && !/\s/.test(content[start - 1])) return null;
  const typed = m[2].toLowerCase();
  const items = snippets.flatMap((s) => (s.trigger?.startsWith(typed) ? [`;${s.trigger}`] : [])).sort();
  return items.length ? { items, start, end: caret } : null;
}
