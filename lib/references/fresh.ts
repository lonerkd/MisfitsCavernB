// Asking again gives something new (owner, 2026-12-28: search was not
// "changing per repeat search"). For the life of the page, each search
// remembers which page it reached and which results it already showed, so the
// same words asked again page on and leave out what was seen; a generated
// search (a scene's music, the script's) also counts how often it was asked,
// so it can move to its next phrasing. Nothing is stored: a reload starts over.

export interface SearchMemory {
  /** Where the next page starts, in the provider's own units (an offset or a page number). */
  next: number;
  /** Where the next page starts when the provider pages by token (YouTube) instead of by number; null when there is no next page. */
  cursor?: string | null;
  /** The keys of every result this search has shown. */
  seen: Set<string>;
}

const memory = new Map<string, SearchMemory>();
const asked = new Map<string, number>();

/** The words of a search, as one key: case and spacing do not make a new search. */
export const searchKey = (scope: string, q: string): string => `${scope}|${q.trim().toLowerCase().replace(/\s+/g, ' ')}`;

/** What this search has shown so far; a first search starts at `start`. */
export function recall(key: string, start = 0): SearchMemory {
  let m = memory.get(key);
  if (!m) { m = { next: start, seen: new Set() }; memory.set(key, m); }
  return m;
}

/** Record what a search just showed and where its next page starts. */
export function remember(key: string, shown: Iterable<string>, next: number, cursor?: string | null): void {
  const m = recall(key);
  for (const k of shown) m.seen.add(k);
  m.next = next;
  if (cursor !== undefined) m.cursor = cursor;
}

/** Start a search over: every result may show again, from the first page. */
export function restart(key: string, start = 0): void {
  memory.set(key, { next: start, seen: new Set() });
}

/** How many times a generated search was asked before this one (0 the first time), counting this one. */
export function nextAttempt(key: string): number {
  const n = asked.get(key) ?? 0;
  asked.set(key, n + 1);
  return n;
}

/** Forget every search (tests). */
export function forgetSearches(): void {
  memory.clear();
  asked.clear();
}
