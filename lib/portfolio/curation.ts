// A person arranges their own portfolio: pin up to three pieces to the top, put the rest in the order they choose. Pure, so the
// manage screen and the tests read the same rules; the database enforces the limit of three and who may change what.

export const MAX_PINNED = 3;

export interface Arrangeable { id: string; pinned?: boolean | null; position?: number | null; year?: number | string | null; created_at?: string | null }

const yearOf = (p: Arrangeable) => (p.year === null || p.year === undefined || p.year === '' ? -Infinity : Number(p.year) || -Infinity);

/** The order the page shows: pinned first, then by chosen position (unarranged pieces after), then newest year, then newest. */
export function arrange<T extends Arrangeable>(list: readonly T[]): T[] {
  return [...list].sort((a, b) =>
    Number(!!b.pinned) - Number(!!a.pinned)
    || (a.position ?? Infinity) - (b.position ?? Infinity)
    || yearOf(b) - yearOf(a)
    || (b.created_at ?? '').localeCompare(a.created_at ?? ''));
}

export interface Placement { id: string; pinned: boolean; position: number }

/** Every piece's place, in the arranged order, as the numbers to save. */
export const placements = (list: readonly Arrangeable[]): Placement[] => arrange(list).map((p, i) => ({ id: p.id, pinned: !!p.pinned, position: i }));

/** The list with a piece moved one step earlier or later within its group (pinned pieces stay in the pinned group). Same list when it cannot move. */
export function move<T extends Arrangeable>(list: readonly T[], id: string, by: -1 | 1): T[] {
  const ordered = arrange(list);
  const i = ordered.findIndex((p) => p.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= ordered.length || !!ordered[i].pinned !== !!ordered[j].pinned) return ordered;
  const next = [...ordered];
  [next[i], next[j]] = [next[j], next[i]];
  return next.map((p, k) => ({ ...p, position: k }));
}

/** Pins or unpins a piece; null (the list unchanged) when that would be a fourth pin. A newly pinned piece goes last among the pinned. */
export function togglePin<T extends Arrangeable>(list: readonly T[], id: string): T[] | null {
  const ordered = arrange(list);
  const target = ordered.find((p) => p.id === id);
  if (!target) return ordered;
  if (!target.pinned && ordered.filter((p) => p.pinned).length >= MAX_PINNED) return null;
  const flipped = ordered.map((p) => (p.id === id ? { ...p, pinned: !p.pinned } : p));
  const pinned = flipped.filter((p) => p.pinned && p.id !== id);
  const rest = flipped.filter((p) => !p.pinned && p.id !== id);
  const changed = flipped.find((p) => p.id === id)!;
  const next = changed.pinned ? [...pinned, changed, ...rest] : [...pinned, changed, ...rest];
  return next.map((p, k) => ({ ...p, position: k }));
}

export interface Showable extends Arrangeable {
  title?: string | null;
  category?: string | null;
  source_project_id?: string | null;
  cover_url?: string | null;
  portfolio_media?: readonly unknown[] | null;
}

const sameKey = (p: Showable) => `${(p.title ?? '').trim().toLowerCase()}|${p.year ?? ''}|${(p.category ?? '').trim().toLowerCase()}`;
const hasPicture = (p: Showable) => !!p.cover_url || (p.portfolio_media?.length ?? 0) > 0;

/**
 * The showcase: the arranged pieces with repeats left out. A project can reach a portfolio twice (a pitch board and a
 * credit, or a piece made by hand and the same film added from its credit), so two pieces from the same source project,
 * or with the same title, year and kind, are one piece on the page. The one placed first keeps its place, but if only a
 * later copy has a picture, that copy shows in its place. `repeats` counts what was left out, so the page can say so;
 * Manage still lists every row.
 */
export function showcase<T extends Showable>(list: readonly T[]): { pieces: T[]; repeats: number } {
  const pieces: T[] = [];
  const bySource = new Map<string, number>();
  const byKey = new Map<string, number>();
  let repeats = 0;
  for (const p of arrange(list)) {
    const key = sameKey(p);
    const at = (p.source_project_id ? bySource.get(p.source_project_id) : undefined) ?? (p.title?.trim() ? byKey.get(key) : undefined);
    if (at !== undefined) {
      repeats++;
      if (!hasPicture(pieces[at]) && hasPicture(p)) pieces[at] = p;
      if (p.source_project_id) bySource.set(p.source_project_id, at);
      continue;
    }
    const i = pieces.push(p) - 1;
    if (p.source_project_id) bySource.set(p.source_project_id, i);
    if (p.title?.trim()) byKey.set(key, i);
  }
  return { pieces, repeats };
}

/**
 * The same repeat rule for a list already in its final order (the public person page reads its order from the database,
 * pins first): a piece with the same title, year and kind as an earlier one is left out, keeping the earlier place, unless
 * only the later copy has a picture, which then shows there.
 */
export function withoutRepeats<T extends Showable>(list: readonly T[], merge?: (kept: T, left: T) => T): T[] {
  const out: T[] = [];
  const at = new Map<string, number>();
  for (const p of list) {
    const key = sameKey(p);
    const i = p.title?.trim() ? at.get(key) : undefined;
    if (i === undefined) { const n = out.push(p) - 1; if (p.title?.trim()) at.set(key, n); continue; }
    const swap = !hasPicture(out[i]) && hasPicture(p);
    const [kept, left] = swap ? [p, out[i]] : [out[i], p];
    out[i] = merge ? merge(kept, left) : kept;
  }
  return out;
}
