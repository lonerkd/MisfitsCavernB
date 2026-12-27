// A piece of gear's own rental cost (Gear › cost) as budget lines. Pure: the planner decides what the budget should hold, the
// writer (lib/supabase/budget-gear.ts) makes the budget match. Budget lines the sync owns start with GEAR_PREFIX.

export const GEAR_PREFIX = 'Equipment · ';
/** The budget group an equipment line sits in, so the chart of accounts files it under 2300 Equipment with no override. */
export const GEAR_GROUP = 'Equipment';

export interface GearCostInput { name: string; cost: number | string | null; status?: string | null }
export interface GearCostLine { name: string; category: string; amount: number }
export interface GearCostPlan { lines: GearCostLine[]; total: number; unpriced: string[] }

export const gearCategory = (name: string) => `${GEAR_PREFIX}${name.trim()}`;

const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * One line per item with a cost above zero, in name order, a repeated name counted once (the first). An item with no
 * cost is listed under `unpriced`, never written as a zero line: an unknown cost is not free gear.
 */
export function gearCostPlan(rows: ReadonlyArray<GearCostInput>): GearCostPlan {
  const seen = new Set<string>();
  const lines: GearCostLine[] = [];
  const unpriced: string[] = [];
  for (const r of rows) {
    const name = (r.name ?? '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const amount = r.cost == null || r.cost === '' ? NaN : cents(Number(r.cost));
    if (Number.isFinite(amount) && amount > 0) lines.push({ name, category: gearCategory(name), amount });
    else unpriced.push(name);
  }
  lines.sort((a, b) => a.name.localeCompare(b.name));
  unpriced.sort((a, b) => a.localeCompare(b));
  return { lines, total: cents(lines.reduce((t, l) => t + l.amount, 0)), unpriced };
}

export interface ExistingLine { id: string; category: string; amount: number | string | null }
export interface GearSyncDiff {
  add: GearCostLine[];
  change: Array<{ id: string; category: string; was: number; amount: number }>;
  remove: ExistingLine[];
}

/** What the writer has to do to make the budget's `Equipment · …` lines equal the plan. Other budget lines are never touched. */
export function gearSyncDiff(existing: ReadonlyArray<ExistingLine>, plan: GearCostPlan): GearSyncDiff {
  const want = new Map(plan.lines.map((l) => [l.category, l]));
  const diff: GearSyncDiff = { add: [], change: [], remove: [] };
  for (const e of existing) {
    if (!e.category.startsWith(GEAR_PREFIX)) continue;
    const w = want.get(e.category);
    if (!w) { diff.remove.push(e); continue; }
    want.delete(e.category);
    if (Number(e.amount) !== w.amount) diff.change.push({ id: e.id, category: e.category, was: Number(e.amount), amount: w.amount });
  }
  diff.add = Array.from(want.values());
  return diff;
}
