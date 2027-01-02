// The owner's view of their productions on Today: for each project they run,
// what needs them — crew who have not answered, tasks past their date, the
// next day on set and whether its call sheet has gone out, issued call sheets
// still waiting on a "got it", and spend over the plan. Pure: the page supplies
// the rows it read.

export interface OwnedProject { id: string; title: string; phase: string }
export interface OwnerData {
  pendingCrew: { project_id: string }[];
  openTasks: { project_id: string; due_date: string | null }[];
  sheets: { project_id: string; shoot_date: string | null; shoot_day: number; shoot_day_id?: string | null; issued_at: string | null }[];
  /** Issued call sheets for today or later that some confirmed crew have not acknowledged. */
  unacked?: UnackedSheet[];
  /** Projects whose spend has passed the plan. */
  overBudget?: string[];
  /** Alerts that could not be read, by name: their flags are missing, not clear. */
  failed?: string[];
}
export interface UnackedSheet { id: string; project_id: string; shoot_day: number; date: string; waiting: number; of: number }

export interface IssuedSheet { id: string; project_id: string; shoot_day: number; shoot_day_id?: string | null; shoot_date: string | null; version: number; issued_at: string | null }

/**
 * A sheet and a day are the same day by the day's record (`shoot_day_id`), the link the film graph keeps; the number is only the
 * fallback for a row that carries no link. A day that was renumbered after its sheet was made still finds its own sheet, and a
 * sheet never rides on another day that happens to hold its old number.
 */
const sheetKey = (s: { project_id: string; shoot_day: number; shoot_day_id?: string | null }) => (s.shoot_day_id ? `id:${s.shoot_day_id}` : `${s.project_id}:${s.shoot_day}`);
const dayKey = (d: ScheduledDay) => (d.id ? `id:${d.id}` : `${d.project_id}:${d.day_number}`);
/** What a lookup by a day's record or by a day number should read: the date for a sheet, from the days read. */
export function dateLookup(days: ScheduledDay[]) {
  const byKey = new Map(days.filter((d) => d.shoot_date).map((d) => [dayKey(d), d.shoot_date as string]));
  const byNumber = new Map(days.filter((d) => d.shoot_date).map((d) => [`${d.project_id}:${d.day_number}`, d.shoot_date as string]));
  return (s: { project_id: string; shoot_day: number; shoot_day_id?: string | null }) => (s.shoot_day_id ? byKey.get(`id:${s.shoot_day_id}`) : byNumber.get(`${s.project_id}:${s.shoot_day}`));
}

/**
 * Issued sheets for today or later (the schedule's date wins over the sheet's copy) that are still waiting on somebody:
 * the same count as the director's glance (confirmed crew, an acknowledgement of the current version).
 */
export function unackedSheets(
  sheets: IssuedSheet[], days: ScheduledDay[], crew: { project_id: string; user_id: string | null }[],
  acks: { call_sheet_id: string; user_id: string; version: number }[], today: string,
): UnackedSheet[] {
  const dateOf = dateLookup(days);
  return sheets.flatMap((s) => {
    const date = dateOf(s) ?? s.shoot_date;
    if (!s.issued_at || !date || date < today) return [];
    const people = new Set(crew.filter((c) => c.project_id === s.project_id && c.user_id).map((c) => c.user_id as string));
    const seen = new Set(acks.filter((a) => a.call_sheet_id === s.id && a.version === s.version && people.has(a.user_id)).map((a) => a.user_id));
    const waiting = people.size - seen.size;
    return waiting > 0 ? [{ id: s.id, project_id: s.project_id, shoot_day: s.shoot_day, date, waiting, of: people.size }] : [];
  }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.shoot_day - b.shoot_day));
}

/**
 * The over-budget alert's rule (internal.budget_check_over): the plan is every budget line plus its fringes and counts only
 * above zero; spend is every expense, committed or paid, plus approved timesheet hours that carry a rate (hours x rate, as
 * `20261228000400` adds); over means strictly more.
 */
export function isOverBudget(
  lines: { amount: number | null; fringe_amount: number | null }[],
  expenses: { amount: number | null }[],
  hours: { hours: number | null; rate: number | null; status: string }[] = [],
): boolean {
  // In cents, so that sums of decimals which meet the plan exactly do not read as over it.
  const cents = (n: number | null) => Math.round(Number(n ?? 0) * 100);
  const planned = lines.reduce((t, l) => t + cents(l.amount) + cents(l.fringe_amount), 0);
  const labour = hours.reduce((t, h) => (h.status === 'approved' && h.rate != null ? t + Math.round(Math.round(Number(h.hours ?? 0) * Number(h.rate) * 100) / 100 * 100) : t), 0);
  const spent = expenses.reduce((t, e) => t + cents(e.amount), 0) + labour;
  return planned > 0 && spent > planned;
}

export interface OwnerRow {
  id: string;
  title: string;
  phase: string;
  pendingCrew: number;
  overdueTasks: number;
  openTasks: number;
  /** The next shoot day on or after today, if any. */
  next: { date: string; day: number; issued: boolean } | null;
  unacked: UnackedSheet[];
  overBudget: boolean;
  /** True when something here needs the owner: an unanswered invite, an overdue task, a day coming up with no call sheet issued, an unacknowledged call sheet, or spend over the plan. */
  needsYou: boolean;
}

export interface ScheduledDay { id?: string; project_id: string; day_number: number; shoot_date: string | null }
/** The call sheets of the scheduled days, whatever their own date says (so one the date filter dropped still counts). */
export interface DaySheet { project_id: string; shoot_day: number; shoot_day_id?: string | null; issued_at: string | null }

/**
 * A shoot day is dated on the schedule before it has a call sheet. The owner's "next day on set" has to see those
 * days too (with no call sheet, so "not issued"), or a dated day without a sheet is invisible until someone makes one.
 * The day's own date is the schedule's: it wins over a call sheet's copy of it. A day that has a sheet keeps what the
 * sheet knows (whether it was issued), even when the sheet itself fell outside the date window the caller read.
 */
export function withScheduledDays(sheets: OwnerData['sheets'], days: ScheduledDay[], daySheets: DaySheet[] = []): OwnerData['sheets'] {
  const dateOf = dateLookup(days);
  const issuedOf = new Map(daySheets.map((s) => [sheetKey(s), s.issued_at]));
  // A sheet with a link is the sheet of that day's record; one without is matched by number.
  const have = new Set(sheets.flatMap((s) => (s.shoot_day_id ? [`id:${s.shoot_day_id}`] : [`${s.project_id}:${s.shoot_day}`])));
  const known = sheets.map((s) => ({ ...s, shoot_date: dateOf(s) ?? s.shoot_date }));
  const extra = days
    .filter((d) => d.shoot_date && !have.has(dayKey(d)) && !have.has(`${d.project_id}:${d.day_number}`))
    .map((d) => ({
      project_id: d.project_id, shoot_date: d.shoot_date, shoot_day: d.day_number, ...(d.id ? { shoot_day_id: d.id } : {}),
      issued_at: issuedOf.get(dayKey(d)) ?? issuedOf.get(`${d.project_id}:${d.day_number}`) ?? null,
    }));
  return [...known, ...extra];
}

/** Whole days from `today` to `date` (both YYYY-MM-DD, local). */
const daysBetween = (today: string, date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);

export function ownerRows(projects: OwnedProject[], data: OwnerData, today: string): OwnerRow[] {
  return projects.map((p) => {
    const tasks = data.openTasks.filter((t) => t.project_id === p.id);
    const overdue = tasks.filter((t) => t.due_date && t.due_date < today).length;
    const upcoming = data.sheets
      .filter((s) => s.project_id === p.id && s.shoot_date && s.shoot_date >= today)
      .sort((a, b) => (a.shoot_date! < b.shoot_date! ? -1 : 1))[0];
    const next = upcoming ? { date: upcoming.shoot_date!, day: upcoming.shoot_day, issued: !!upcoming.issued_at } : null;
    const pendingCrew = data.pendingCrew.filter((c) => c.project_id === p.id).length;
    // A shoot day within the week whose call sheet has not gone out is the thing that bites.
    const unissuedSoon = !!next && !next.issued && daysBetween(today, next.date) <= 7;
    const unacked = (data.unacked ?? []).filter((s) => s.project_id === p.id);
    const overBudget = (data.overBudget ?? []).includes(p.id);
    return { id: p.id, title: p.title, phase: p.phase, pendingCrew, overdueTasks: overdue, openTasks: tasks.length, next, unacked, overBudget, needsYou: pendingCrew > 0 || overdue > 0 || unissuedSoon || unacked.length > 0 || overBudget };
  }).sort((a, b) => Number(b.needsYou) - Number(a.needsYou) || a.title.localeCompare(b.title));
}
