// Long-list navigation (Run C, 3.69 scale): the pure half of moving through
// hundreds of scenes without scrolling for ages — grouping, jump-to-scene
// matching, and the device-local preferences (density, grouping) that go
// with it. The bar itself is components/ui/LongListNav.tsx; this file stays
// DOM-free so the matching rules are testable without a render.
//
// Perf note: lists adopting this keep every row in the DOM and lean on
// `content-visibility: auto` (see the adopting views' CSS) instead of
// windowing. At a few hundred rows the DOM is not the bottleneck — layout
// and paint of off-screen rows are, and content-visibility skips both while
// keeping scrollIntoView, find-in-page, focus order and expanded rows
// honest, which a windowed list breaks or has to fake.

export type LongListDensity = 'comfortable' | 'compact';

export interface LongListGroup<T> {
  key: string;
  label: string;
  items: T[];
}

/**
 * Group items by a key, keeping each group's items in input order. Groups
 * come out in first-seen order unless `compareKeys` is given; the empty key
 * (the "none of these" bucket — no location, not scheduled) always sorts
 * last, whatever the comparator says.
 */
export function groupLongList<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  labelOf: (key: string) => string,
  compareKeys?: (a: string, b: string) => number,
): LongListGroup<T>[] {
  const byKey = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = byKey.get(key);
    if (list) list.push(item);
    else byKey.set(key, [item]);
  }
  const keys = Array.from(byKey.keys());
  if (compareKeys) keys.sort(compareKeys);
  keys.sort((a, b) => (a === '' ? 1 : 0) - (b === '' ? 1 : 0));
  return keys.map((key) => ({ key, label: labelOf(key), items: byKey.get(key)! }));
}

export interface JumpCandidate {
  /** The scene's number as people read it ("12", "12A"). */
  label: string;
  /** The heading (or title) text a person would type a fragment of. */
  heading: string;
}

/**
 * What a jump query lands on, in the order a person means it: an exact scene
 * number/label first ("12", "12a"), then a heading that starts with the
 * query ("int. cave"), then a heading containing it ("cave"). A bare number
 * never substring-matches a heading, so "1" cannot land on scene 21's
 * "INT. ROOM 1". Returns the index into `items`, or -1.
 */
export function findJumpTarget<T extends JumpCandidate>(items: readonly T[], query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return -1;
  const exact = items.findIndex((x) => x.label.trim().toLowerCase() === q);
  if (exact >= 0) return exact;
  if (/^\d+$/.test(q)) return -1;
  const prefix = items.findIndex((x) => x.heading.trim().toLowerCase().startsWith(q));
  if (prefix >= 0) return prefix;
  return items.findIndex((x) => x.heading.toLowerCase().includes(q));
}

/** Where keyboard traversal lands: clamped, never wrapping past either end. */
export function stepLongListIndex(current: number, delta: number, count: number): number {
  if (count <= 0) return -1;
  if (current < 0) return delta >= 0 ? 0 : count - 1;
  return Math.min(count - 1, Math.max(0, current + delta));
}

/** A device-level choice (density, grouping) kept in localStorage. */
export function readLongListChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw != null && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeLongListChoice(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // A device that refuses storage just re-picks next visit.
  }
}
