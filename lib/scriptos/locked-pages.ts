// Locked pages (wishlist 4.9). When a draft is locked its pages keep their numbers: a page that grows past its end
// does not push the rest of the script one page down, it spills onto "12A"; a page whose scenes were all cut is
// listed as OMITTED. The locked draft is the revision snapshot; the current script is paginated on its own and every
// page takes the locked number of the lines it still carries.
//
// Pure: the PDF asks this module for each page's label, so a page number reads the same everywhere.

import * as DiffLib from 'diff';
import { paginate, pageOfLines, type PageLine, type PaginateOptions } from './paginate';

export interface LockedPageLabels {
  /** One label per current page: "12", or "12A" for a page added after the lock. */
  labels: string[];
  /** Locked page numbers (1-based) none of whose lines survive: printed as "12 OMITTED". */
  omitted: number[];
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** 12 -> 12A, 12A -> 12B, 12Z -> 12ZA. */
function nextLabel(label: string): string {
  const m = label.match(/^(\d+)([A-Z]*)$/);
  if (!m) return `${label}A`;
  const [, n, suffix] = m;
  if (!suffix) return `${n}A`;
  const i = LETTERS.indexOf(suffix[suffix.length - 1]);
  return i < LETTERS.length - 1 ? `${n}${suffix.slice(0, -1)}${LETTERS[i + 1]}` : `${n}${suffix}A`;
}

const key = (l: PageLine) => `${l.type}\u0000${l.text}`;

/** For each current line, the index of the locked line it still is (or null for a line added since). */
function matchLines(current: PageLine[], locked: PageLine[]): (number | null)[] {
  const out: (number | null)[] = new Array(current.length).fill(null);
  const changes = DiffLib.diffArrays(locked.map(key), current.map(key));
  let li = 0;
  let ci = 0;
  for (const c of changes) {
    const n = c.count ?? c.value.length;
    if (c.added) ci += n;
    else if (c.removed) li += n;
    else for (let k = 0; k < n; k++) out[ci++] = li++;
  }
  return out;
}

/** The lines of the current script that are new or changed since the locked draft: the ones a revised page marks with an
 *  asterisk in its right margin. Blank lines are never marked. Same line matching the page labels use. */
export function changedLineMarks(current: PageLine[], locked: PageLine[]): Set<number> {
  const match = matchLines(current, locked);
  const out = new Set<number>();
  match.forEach((m, i) => { if (m === null && current[i].text.trim() !== '') out.add(i); });
  return out;
}

export function lockedPageLabels(current: PageLine[], locked: PageLine[], opts: PaginateOptions): LockedPageLabels {
  const curPages = paginate(current, opts);
  const lockedPages = paginate(locked, opts);
  const lockedPageOf = pageOfLines(lockedPages, locked.length);
  const curPageOf = pageOfLines(curPages, current.length);
  const match = matchLines(current, locked);

  // The locked page each current page mostly stands on: the one most of its surviving lines come from
  // (a tie goes to the later page, so a page's tail is what keeps its number).
  const tally: Map<number, number>[] = curPages.map(() => new Map());
  match.forEach((m, i) => {
    if (m === null) return;
    const t = tally[curPageOf[i]];
    t.set(lockedPageOf[m], (t.get(lockedPageOf[m]) ?? 0) + 1);
  });
  const anchor: (number | null)[] = tally.map((t) => {
    let best: number | null = null;
    let bestN = 0;
    for (const [pg, n] of t) if (n > bestN || (n === bestN && best !== null && pg > best)) { best = pg; bestN = n; }
    return best;
  });

  const used = new Set<number>();
  const labels: string[] = [];
  let previous = '1';
  curPages.forEach((_, p) => {
    const a = anchor[p];
    // A page with no surviving line, or whose locked page is already taken, is an added page.
    const own = a !== null && !used.has(a) ? a : null;
    if (own !== null) {
      used.add(own);
      previous = String(own + 1);
      labels.push(previous);
    } else {
      previous = nextLabel(previous);
      labels.push(previous);
    }
  });

  const survives = new Set<number>();
  match.forEach((m) => { if (m !== null) survives.add(lockedPageOf[m]); });
  const omitted: number[] = [];
  lockedPages.forEach((_, n) => { if (!survives.has(n) && !used.has(n)) omitted.push(n + 1); });
  return { labels, omitted };
}

export interface PageSlot {
  /** "12", "12A" or "12 OMITTED". */
  label: string;
  /** Index into the current pages, or null for an omitted page (printed as a stub). */
  page: number | null;
}

/** The pages to print in order: omitted locked pages sit where they were, right after the page before them. */
export function pageSlots(labels: string[], omitted: number[]): PageSlot[] {
  const out: PageSlot[] = [];
  const pending = [...omitted].sort((a, b) => a - b);
  const flush = (upTo: number) => {
    while (pending.length && pending[0] < upTo) out.push({ label: `${pending.shift()} OMITTED`, page: null });
  };
  labels.forEach((label, page) => {
    flush(parseInt(label, 10));
    out.push({ label, page });
  });
  flush(Infinity);
  return out;
}

/** The snapshot the PDF follows: the newest locked revision, from the database copy when it has one (a lock made on
 *  another device), else from this browser's cache. Empty when nothing is locked. */
export function referenceSnapshot(fromDb: { snapshot: string }[], fromCache: { snapshot: string }[]): string {
  const list = fromDb.length ? fromDb : fromCache;
  return list.length ? list[list.length - 1].snapshot : '';
}
