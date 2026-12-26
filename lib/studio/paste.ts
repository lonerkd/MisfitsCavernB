// Paste to capture (backlog 3.66 b): an image or a link pasted onto the
// Library's References keeps it, the way a phone's capture keeps a photo.
// Pure, so what counts as a capture is unit-tested without a clipboard.

/** What a paste brings in: files (a copied image), one web address, or nothing worth keeping. */
export type PasteCapture = { kind: 'files'; files: File[] } | { kind: 'link'; url: string } | null;

/** The slice of a DataTransfer the reader needs (a real ClipboardEvent's clipboardData fits). */
export interface ClipboardLike {
  files?: ArrayLike<File> | null;
  getData: (type: string) => string;
}

/**
 * A pasted web address, or null. One address alone, http or https: a
 * sentence that happens to hold a link is text, not a capture (pasting a
 * paragraph should never quietly add a link to the library).
 */
export function pastedUrl(text: string): string | null {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(t);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

/** What a paste captures: files win (a copied image often carries its address as text too), then one address. */
export function readPaste(data: ClipboardLike | null | undefined): PasteCapture {
  if (!data) return null;
  const files = Array.from(data.files ?? []).filter((f) => f && f.size > 0);
  if (files.length) return { kind: 'files', files };
  const url = pastedUrl(data.getData('text/uri-list').split(/\r?\n/).find((l) => l && !l.startsWith('#')) ?? '') ?? pastedUrl(data.getData('text/plain'));
  return url ? { kind: 'link', url } : null;
}

/**
 * Whether a paste is the page's to take. A paste into a field, an editable
 * area or an open dialog belongs there; only a paste onto the page itself is
 * a capture.
 */
export function pasteIsForThePage(target: EventTarget | null): boolean {
  const el = target as (Element & { isContentEditable?: boolean }) | null;
  if (!el || typeof el.closest !== 'function') return true;
  if (el.isContentEditable) return false;
  return !el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"]');
}

/**
 * Plain text pasted for the spark field (BACKLOG 3.88, slice 4): the clipboard's text, trimmed, or null when it is empty or the paste
 * brings files (those are the Library's). `readPaste` is unchanged.
 */
export function readPastedText(data: ClipboardLike | null | undefined): string | null {
  if (!data) return null;
  if (Array.from(data.files ?? []).some((f) => f && f.size > 0)) return null;
  const text = (data.getData('text/plain') ?? '').trim();
  return text || null;
}
