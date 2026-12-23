// Money, summed: each budget line's plan against what's committed (purchase
// orders out) and paid, plus approved labour from timesheets. Pure.

export interface BudgetLine { id: string; category: string; description?: string | null; amount: number | string | null; /** The fringe the database keeps on this line; the line costs `amount + fringe_amount`. */ fringe_amount?: number | string | null; /** The currency the line was written in (money slice 4); null or the project's own currency means no conversion. */ currency?: string | null; /** Units of project currency per 1 unit of the line's currency, stored when the line was written; used only when `currency` differs from the project's. */ fx_rate?: number | string | null }
export interface SpendLine { id: string; budget_item_id: string | null; amount: number | string; status: string }
export interface HoursLine { user_id: string | null; hours: number | string; rate: number | string | null; status: string }

export interface LineMoney {
  id: string;
  label: string;
  planned: number;
  committed: number;
  paid: number;
  /** The base the line was written with, and the fringe on it; `planned` is their sum. All three are in the project's currency (converted at `fx`). */
  base: number;
  fringe: number;
  /** Planned less committed and paid; negative is over. */
  left: number;
  /** The fx rate applied to this line (1 when the line is in the project's currency, or when no project currency was given). */
  fx: number;
  /** The line's own currency as written, or null when it carries none (the project's currency). */
  currency: string | null;
}

export interface MoneySummary {
  lines: LineMoney[];
  /** Spend not charged to any budget line. */
  unassigned: { committed: number; paid: number };
  labour: { paid: number; hours: number; pendingHours: number; unratedHours: number };
  totals: { planned: number; committed: number; paid: number; left: number };
  /** Lines written in another currency with no stored fx rate: their plan is counted at face value until a rate is stored. */
  fxMissing: number;
}

const n = (v: number | string | null | undefined) => (v == null || v === '' ? 0 : Number(v) || 0);
const cents = (v: number) => Math.round(v * 100) / 100;

/**
 * The rate that converts a line into the project's currency (money slice 4): 1 when the line is in the project's own
 * currency (or carries none), the line's stored `fx_rate` when it is in another currency, and null when the line is in
 * another currency but stores no usable rate — its plan can only be counted at face value, and callers say so.
 */
export function fxRateOf(line: Pick<BudgetLine, 'currency' | 'fx_rate'>, projectCurrency: string): number | null {
  const own = (line.currency ?? '').trim().toUpperCase();
  if (!own || own === projectCurrency.trim().toUpperCase()) return 1;
  const r = n(line.fx_rate);
  return r > 0 ? r : null;
}

/** What a line's plan (base + fringe) is worth in the project's currency, at its stored rate. Pure. */
export function plannedInProject(line: Pick<BudgetLine, 'amount' | 'fringe_amount' | 'currency' | 'fx_rate'>, projectCurrency: string): number {
  return cents((n(line.amount) + n(line.fringe_amount)) * (fxRateOf(line, projectCurrency) ?? 1));
}

export function moneySummary(lines: BudgetLine[], spend: SpendLine[], hours: HoursLine[], projectCurrency = ''): MoneySummary {
  const byLine = new Map<string, { committed: number; paid: number }>();
  const unassigned = { committed: 0, paid: 0 };
  for (const e of spend) {
    const bucket = e.budget_item_id ? (byLine.get(e.budget_item_id) ?? { committed: 0, paid: 0 }) : unassigned;
    if (e.status === 'paid') bucket.paid += n(e.amount); else bucket.committed += n(e.amount);
    if (e.budget_item_id) byLine.set(e.budget_item_id, bucket);
  }
  let fxMissing = 0;
  const out = lines.map((l) => {
    const m = byLine.get(l.id) ?? { committed: 0, paid: 0 };
    // Spend is in the project's currency; only the plan converts, at the rate stored on the line (slice 4). With no
    // project currency given there is nothing to convert into, and every line counts at face value as it always has.
    const fx = projectCurrency ? fxRateOf(l, projectCurrency) : 1;
    if (fx === null) fxMissing += 1;
    const rate = fx ?? 1;
    const base = cents(n(l.amount) * rate);
    const fringe = cents(n(l.fringe_amount) * rate);
    const planned = cents(base + fringe);
    return {
      id: l.id,
      label: l.description ? `${l.category} — ${l.description}` : l.category,
      base, fringe,
      planned, committed: cents(m.committed), paid: cents(m.paid),
      left: cents(planned - m.committed - m.paid),
      fx: rate, currency: l.currency ? l.currency.toUpperCase() : null,
    };
  });

  const labour = { paid: 0, hours: 0, pendingHours: 0, unratedHours: 0 };
  for (const t of hours) {
    if (t.status === 'approved') {
      labour.hours += n(t.hours);
      if (t.rate == null) labour.unratedHours += n(t.hours);
      else labour.paid += n(t.hours) * n(t.rate);
    } else if (t.status === 'submitted') {
      labour.pendingHours += n(t.hours);
    }
  }
  labour.paid = cents(labour.paid);

  const planned = out.reduce((s, l) => s + l.planned, 0);
  const committed = out.reduce((s, l) => s + l.committed, 0) + unassigned.committed;
  const paid = out.reduce((s, l) => s + l.paid, 0) + unassigned.paid + labour.paid;
  return {
    lines: out,
    unassigned: { committed: cents(unassigned.committed), paid: cents(unassigned.paid) },
    labour,
    totals: { planned: cents(planned), committed: cents(committed), paid: cents(paid), left: cents(planned - committed - paid) },
    fxMissing,
  };
}

export const money = (v: number) =>
  (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });

export interface DayLabour { paid: number; hours: number; pendingHours: number; unratedHours: number }

/**
 * Labour on each shoot day, from the hours people logged on the day's date (the same rules as the money summary: approved hours at
 * their rate are labour, submitted hours are pending, approved hours with no rate are unrated). Days with no date have no labour here.
 * `days` maps a shoot day number to its date (YYYY-MM-DD). Pure.
 */
export function labourByDay(hours: Array<HoursLine & { work_date: string }>, days: ReadonlyMap<number, string>): Map<number, DayLabour> {
  const dayOf = new Map<string, number>();
  for (const [day, date] of days) dayOf.set(date, day);
  const out = new Map<number, DayLabour>();
  for (const t of hours) {
    const day = dayOf.get(t.work_date);
    if (day == null) continue;
    const row = out.get(day) ?? { paid: 0, hours: 0, pendingHours: 0, unratedHours: 0 };
    if (t.status === 'approved') {
      row.hours += n(t.hours);
      if (t.rate == null) row.unratedHours += n(t.hours);
      else row.paid += n(t.hours) * n(t.rate);
    } else if (t.status === 'submitted') {
      row.pendingHours += n(t.hours);
    }
    out.set(day, row);
  }
  for (const row of out.values()) row.paid = cents(row.paid);
  return out;
}
