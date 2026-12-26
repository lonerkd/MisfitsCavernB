// A location's own cost (Locations › cost) as budget lines. Pure: the planner decides what the budget should hold, the
// writer (lib/supabase/budget-locations.ts) makes the budget match. Budget lines the sync owns start with LOCATION_PREFIX.

export const LOCATION_PREFIX = 'Locations · ';
/** The budget group a location line sits in, so the chart of accounts files it under 2400 Locations with no override. */
export const LOCATION_GROUP = 'Locations';

export interface LocationCostInput { name: string; cost: number | string | null; status?: string | null }
export interface LocationCostLine { name: string; category: string; amount: number }
export interface LocationCostPlan { lines: LocationCostLine[]; total: number; unpriced: string[] }

export const locationCategory = (name: string) => `${LOCATION_PREFIX}${name.trim()}`;

const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * One line per place with a cost above zero, in name order, a repeated name counted once (the first). A place with no
 * cost is listed under `unpriced`, never written as a zero line: an unknown cost is not a free location.
 */
export function locationCostPlan(rows: ReadonlyArray<LocationCostInput>): LocationCostPlan {
  const seen = new Set<string>();
  const lines: LocationCostLine[] = [];
  const unpriced: string[] = [];
  for (const r of rows) {
    const name = (r.name ?? '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const amount = r.cost == null || r.cost === '' ? NaN : cents(Number(r.cost));
    if (Number.isFinite(amount) && amount > 0) lines.push({ name, category: locationCategory(name), amount });
    else unpriced.push(name);
  }
  lines.sort((a, b) => a.name.localeCompare(b.name));
  unpriced.sort((a, b) => a.localeCompare(b));
  return { lines, total: cents(lines.reduce((t, l) => t + l.amount, 0)), unpriced };
}

export interface ExistingLine { id: string; category: string; amount: number | string | null }
export interface LocationSyncDiff {
  add: LocationCostLine[];
  change: Array<{ id: string; category: string; was: number; amount: number }>;
  remove: ExistingLine[];
}

/** What the writer has to do to make the budget's `Locations · …` lines equal the plan. Other budget lines are never touched. */
export function locationSyncDiff(existing: ReadonlyArray<ExistingLine>, plan: LocationCostPlan): LocationSyncDiff {
  const want = new Map(plan.lines.map((l) => [l.category, l]));
  const diff: LocationSyncDiff = { add: [], change: [], remove: [] };
  for (const e of existing) {
    if (!e.category.startsWith(LOCATION_PREFIX)) continue;
    const w = want.get(e.category);
    if (!w) { diff.remove.push(e); continue; }
    want.delete(e.category);
    if (Number(e.amount) !== w.amount) diff.change.push({ id: e.id, category: e.category, was: Number(e.amount), amount: w.amount });
  }
  diff.add = Array.from(want.values());
  return diff;
}
