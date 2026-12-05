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

/** The text with the `;word` before the caret replaced by its snippet, and where the caret goes; null when nothing expands. */
export function expandSnippet(content: string, caret: number, snippets: readonly Snippet[]): { next: string; caret: number; trigger: string } | null {
  const hit = snippetAt(content, caret, snippets);
  if (!hit) return null;
  const next = content.slice(0, hit.start) + hit.snippet.text + content.slice(caret);
  return { next, caret: hit.start + hit.snippet.text.length, trigger: hit.snippet.trigger! };
}
