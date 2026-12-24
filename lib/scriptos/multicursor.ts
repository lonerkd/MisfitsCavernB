/**
 * Several carets and selections at once in the script (wishlist 4.7): type, delete and move in many places together,
 * select the next copy of a word, add a caret on the line above or below, or select a block (the same columns across
 * lines). Pure: the editor holds the ranges and feeds keys through `applyKey`; it never reaches the DOM.
 *
 * A range is { anchor, head } in text offsets; the head is where its caret is. Ranges never overlap: after every change
 * they are sorted and touching ones are merged (`normalize`).
 */

export interface Range { anchor: number; head: number }

const lo = (r: Range) => Math.min(r.anchor, r.head);
const hi = (r: Range) => Math.max(r.anchor, r.head);
const caret = (at: number): Range => ({ anchor: at, head: at });

/** Sorted, clamped to the text, with overlapping or touching selections merged (two carets at one spot become one). */
export function normalize(text: string, ranges: Range[]): Range[] {
  const n = text.length;
  const clamped = ranges.map((r) => ({ anchor: Math.max(0, Math.min(n, r.anchor)), head: Math.max(0, Math.min(n, r.head)) }));
  clamped.sort((a, b) => lo(a) - lo(b) || hi(a) - hi(b));
  const out: Range[] = [];
  for (const r of clamped) {
    const last = out[out.length - 1];
    if (last && (lo(r) < hi(last) || (lo(r) === hi(last) && (lo(r) === hi(r) || lo(last) === hi(last))) || (lo(r) === lo(last) && hi(r) === hi(last)))) {
      const start = Math.min(lo(last), lo(r));
      const end = Math.max(hi(last), hi(r));
      const forward = last.head >= last.anchor;
      out[out.length - 1] = forward ? { anchor: start, head: end } : { anchor: end, head: start };
    } else out.push(r);
  }
  return out;
}

/** Where each line starts. */
function lineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return starts;
}

function lineOf(starts: number[], at: number): number {
  let a = 0;
  let b = starts.length - 1;
  while (a < b) {
    const m = (a + b + 1) >> 1;
    if (starts[m] <= at) a = m; else b = m - 1;
  }
  return a;
}

const lineEnd = (text: string, starts: number[], line: number) => (line + 1 < starts.length ? starts[line + 1] - 1 : text.length);

/**
 * Replace each range's text with what `edit` returns for it, all at once; each caret lands after its new text (or `at`
 * characters into it, for an edit that wants the caret inside what it put there).
 */
function replaceEach(text: string, ranges: Range[], edit: (r: Range, text: string) => { from: number; to: number; insert: string; at?: number }): { text: string; ranges: Range[] } {
  const sorted = normalize(text, ranges);
  const edits = sorted.map((r) => edit(r, text));
  let out = '';
  let cursor = 0;
  const next: Range[] = [];
  for (const e of edits) {
    const from = Math.max(e.from, cursor);
    out += text.slice(cursor, from);
    next.push(caret(out.length + (e.at ?? e.insert.length)));
    out += e.insert;
    cursor = Math.max(cursor, e.to);
  }
  out += text.slice(cursor);
  return { text: out, ranges: normalize(out, next) };
}

export function insertAt(text: string, ranges: Range[], insert: string) {
  return replaceEach(text, ranges, (r) => ({ from: lo(r), to: hi(r), insert }));
}

export function deleteBackward(text: string, ranges: Range[]) {
  return replaceEach(text, ranges, (r) => (lo(r) !== hi(r) ? { from: lo(r), to: hi(r), insert: '' } : { from: Math.max(0, r.head - 1), to: r.head, insert: '' }));
}

export function deleteForward(text: string, ranges: Range[]) {
  return replaceEach(text, ranges, (r, t) => (lo(r) !== hi(r) ? { from: lo(r), to: hi(r), insert: '' } : { from: r.head, to: Math.min(t.length, r.head + 1), insert: '' }));
}

/**
 * Carry the ranges through a change that did not come from them (a co-writer's words arriving). The change is read as
 * one replacement: what the two texts share at the start and at the end stays, the middle is replaced. A position
 * before the change stays; one after it moves by the change's size; one inside the replaced middle lands at the end of
 * what replaced it (a deletion collapses it to the cut); one exactly at the start stays before an insertion there.
 * Ranges that meet afterwards merge, as everywhere (`normalize`), so the result is the same whatever order they came in.
 */
export function mapThroughChange(oldText: string, newText: string, ranges: Range[]): Range[] {
  if (oldText === newText) return normalize(newText, ranges);
  const max = Math.min(oldText.length, newText.length);
  let start = 0;
  while (start < max && oldText[start] === newText[start]) start++;
  let tail = 0;
  while (tail < max - start && oldText[oldText.length - 1 - tail] === newText[newText.length - 1 - tail]) tail++;
  const oldEnd = oldText.length - tail;
  const newEnd = newText.length - tail;
  const map = (at: number) => (at <= start ? at : at >= oldEnd ? at + (newEnd - oldEnd) : newEnd);
  return normalize(newText, ranges.map((r) => ({ anchor: map(r.anchor), head: map(r.head) })));
}

/**
 * Tab at every caret: the line each caret is on takes the next element type in the cycle (Shift: the previous), as it
 * does for one caret (an empty line starts `onEmpty`, as one caret's Tab starts a scene). `typeOf` says what a line (0-based) is now; `transform` rewrites it as the new type. Two carets on
 * one line cycle it once; an empty line starts `onEmpty` when given, else it is left alone.
 * Every caret lands at the end of its line.
 */
export function cycleEach<T extends string>(
  text: string,
  ranges: Range[],
  typeOf: (lineIndex: number) => T | undefined,
  reverse: boolean,
  cycle: readonly T[],
  transform: (line: string, type: T) => string,
  /** What a caret on an empty line starts (the caret lands `at` characters into it); without it the line is left alone. */
  onEmpty?: { insert: string; at: number },
): { text: string; ranges: Range[] } {
  const starts = lineStarts(text);
  const done = new Set<number>();
  return replaceEach(text, ranges, (r, t) => {
    const index = lineOf(starts, r.head);
    const from = starts[index];
    const to = lineEnd(t, starts, index);
    const line = t.slice(from, to);
    const trailing = to === t.length && from > 0;
    if (done.has(index)) return { from: to, to, insert: '' };
    done.add(index);
    if (!line.trim() && !trailing) return onEmpty ? { from: lo(r), to: hi(r), insert: onEmpty.insert, at: onEmpty.at } : { from: to, to, insert: '' };
    const at = cycle.indexOf(typeOf(index) as T);
    const base = at === -1 ? 0 : at;
    const nextType = cycle[(base + (reverse ? -1 : 1) + cycle.length) % cycle.length];
    return { from, to, insert: transform(line, nextType) };
  });
}

/** A replacement for the words before a caret, or null when there is nothing to expand there. */
export type Expansion = { from: number; to: number; insert: string; at: number };

/**
 * Expand at every bare caret that has something to expand before it (a stash `;trigger`); the others stay. Each caret
 * lands where its own expansion says (`at`, a snippet's `{cursor}`). The text is the same when nothing expanded.
 */
export function expandEach(text: string, ranges: Range[], expansionAt: (text: string, caret: number) => Expansion | null): { text: string; ranges: Range[] } {
  return replaceEach(text, ranges, (r, t) => {
    if (lo(r) === hi(r)) {
      const x = expansionAt(t, r.head);
      if (x && x.to === r.head) return x;
    }
    return { from: lo(r), to: hi(r), insert: t.slice(lo(r), hi(r)) };
  });
}

/** What the editor would offer at a caret: the items, and the span an accepted one replaces. */
export interface Offer { items: string[]; start: number; end: number }

/**
 * Accept a suggestion at every caret that is being offered it (Enter or Tab on the suggestion list, wishlist 4.7).
 * Each caret is asked on its own (`offerAt`, the same reading the single caret uses), so "MA|", "MAY|" and "MAYA|"
 * each get the whole word replaced by the item, and a caret the item is not on offer at is left where it is. Only a
 * bare caret takes a suggestion; a selection stays as it is. Every caret lands after the item it took.
 */
export function acceptEach(text: string, ranges: Range[], item: string, offerAt: (text: string, caret: number) => Offer | null): { text: string; ranges: Range[] } {
  return replaceEach(text, ranges, (r, t) => {
    if (lo(r) === hi(r)) {
      const offer = offerAt(t, r.head);
      if (offer && offer.end === r.head && offer.items.includes(item)) return { from: offer.start, to: offer.end, insert: item };
    }
    return { from: lo(r), to: hi(r), insert: t.slice(lo(r), hi(r)) };
  });
}

export type Move = 'left' | 'right' | 'up' | 'down' | 'home' | 'end';

/** Move every caret; with `extend`, each selection grows from its anchor instead. */
export function move(text: string, ranges: Range[], dir: Move, extend = false): Range[] {
  const starts = lineStarts(text);
  return normalize(text, ranges.map((r) => {
    let head = r.head;
    // A plain left or right on a selection collapses it to that side, as a text box does.
    if (!extend && lo(r) !== hi(r) && (dir === 'left' || dir === 'right')) return caret(dir === 'left' ? lo(r) : hi(r));
    const line = lineOf(starts, head);
    const col = head - starts[line];
    if (dir === 'left') head = Math.max(0, head - 1);
    else if (dir === 'right') head = Math.min(text.length, head + 1);
    else if (dir === 'home') head = starts[line];
    else if (dir === 'end') head = lineEnd(text, starts, line);
    else {
      const to = dir === 'up' ? line - 1 : line + 1;
      if (to < 0) head = 0;
      else if (to >= starts.length) head = text.length;
      else head = Math.min(starts[to] + col, lineEnd(text, starts, to));
    }
    return extend ? { anchor: r.anchor, head } : caret(head);
  }));
}

/** A caret on the line above or below the outermost one, at the same column (clamped to that line). */
export function addCaretVertical(text: string, ranges: Range[], dir: 'up' | 'down'): Range[] {
  if (!ranges.length) return ranges;
  const starts = lineStarts(text);
  const sorted = normalize(text, ranges);
  const edge = dir === 'down' ? sorted[sorted.length - 1] : sorted[0];
  const line = lineOf(starts, edge.head);
  const to = dir === 'down' ? line + 1 : line - 1;
  if (to < 0 || to >= starts.length) return sorted;
  const col = edge.head - starts[line];
  return normalize(text, [...sorted, caret(Math.min(starts[to] + col, lineEnd(text, starts, to)))]);
}

const WORD = /[\p{L}\p{N}'_-]/u;

/** The word around a position, or null between words. */
export function wordAt(text: string, at: number): Range | null {
  let a = at;
  let b = at;
  while (a > 0 && WORD.test(text[a - 1])) a--;
  while (b < text.length && WORD.test(text[b])) b++;
  return a === b ? null : { anchor: a, head: b };
}

/**
 * Select the next copy (Ctrl/⌘ D): a bare caret first selects its word; then each press adds the next place the same
 * text appears after the last selection, wrapping to the top, skipping what is already selected. Case-sensitive, so a
 * character's cue (MAYA) and her name in action (Maya) are told apart.
 */
export function selectNext(text: string, ranges: Range[]): Range[] {
  const sorted = normalize(text, ranges);
  if (!sorted.length) return sorted;
  const last = ranges[ranges.length - 1];
  if (lo(last) === hi(last)) {
    const w = wordAt(text, last.head);
    if (!w) return sorted;
    return normalize(text, [...ranges.slice(0, -1), w]);
  }
  const needle = text.slice(lo(last), hi(last));
  const taken = new Set(sorted.map((r) => lo(r)));
  let from = hi(last);
  for (let tries = 0; tries < 2; tries++) {
    let at = text.indexOf(needle, from);
    while (at !== -1 && taken.has(at)) at = text.indexOf(needle, at + 1);
    if (at !== -1) return normalize(text, [...sorted, { anchor: at, head: at + needle.length }]);
    from = 0;
  }
  return sorted;
}

/** A block: the same columns on every line from the anchor's to the head's (each clamped to its line's length). */
export function blockSelect(text: string, anchor: number, head: number): Range[] {
  const starts = lineStarts(text);
  const la = lineOf(starts, anchor);
  const lh = lineOf(starts, head);
  const ca = anchor - starts[la];
  const ch = head - starts[lh];
  const out: Range[] = [];
  const step = lh >= la ? 1 : -1;
  for (let l = la; ; l += step) {
    const end = lineEnd(text, starts, l);
    out.push({ anchor: Math.min(starts[l] + ca, end), head: Math.min(starts[l] + ch, end) });
    if (l === lh) break;
  }
  return normalize(text, out);
}

export interface KeyLike { key: string; shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }

/**
 * One key for every caret. Returns the new text and ranges, or null when the key is not one this handles (the editor
 * then leaves it to the browser, or ends multi-caret mode first). Escape is the editor's: it drops the extra carets.
 */
export function applyKey(text: string, ranges: Range[], e: KeyLike): { text: string; ranges: Range[] } | null {
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'Backspace' && !mod && !e.altKey) return deleteBackward(text, ranges);
  if (e.key === 'Delete' && !mod && !e.altKey) return deleteForward(text, ranges);
  if (e.key === 'Enter' && !mod && !e.altKey) return insertAt(text, ranges, '\n');
  if (e.key === 'Tab') return null;
  const dirs: Record<string, Move> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end' };
  if (dirs[e.key] && !mod && !e.altKey) return { text, ranges: move(text, ranges, dirs[e.key], !!e.shiftKey) };
  if (e.key.length === 1 && !mod && !e.altKey) return insertAt(text, ranges, e.key);
  return null;
}
