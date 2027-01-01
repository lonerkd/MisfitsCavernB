// What the pitch deck says about the making of it (BACKLOG 3.51): the budget's top line, the schedule and the team, each from the
// project's own data. Pure: the deck hands over what it read; a part with nothing to say is null, so the slide names only what is there.

export interface PitchPlanInput {
  /** The budget's planned total and line count, or null when the reader may not see the budget (or there is none). */
  budget: { planned: number; lines: number; approved: boolean } | null;
  /** ISO dates (yyyy-mm-dd) of the shoot days that have one, and how many shoot days there are in all. */
  shootDates: readonly string[];
  shootDays: number;
  team: ReadonlyArray<{ name: string; role: string }>;
}

export interface PitchPlan { budget: string | null; schedule: string | null; team: string[] }

const MAX_TEAM = 10;
const day = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function pitchPlan(i: PitchPlanInput): PitchPlan {
  const budget = i.budget && i.budget.lines > 0
    ? `$${Math.round(i.budget.planned).toLocaleString('en-US')} across ${plural(i.budget.lines, 'line')}${i.budget.approved ? ', approved' : ', not yet approved'}`
    : null;
  const dates = [...i.shootDates].filter(Boolean).sort();
  const schedule = i.shootDays <= 0 ? null
    : dates.length === 0 ? `${plural(i.shootDays, 'shoot day')}, not yet dated`
    : dates.length === 1 ? `${plural(i.shootDays, 'shoot day')}, on ${day(dates[0])}`
    : `${plural(i.shootDays, 'shoot day')}, ${day(dates[0])} to ${day(dates[dates.length - 1])}`;
  const team = i.team.filter((m) => m.name.trim()).slice(0, MAX_TEAM).map((m) => `${m.name} · ${m.role}`);
  return { budget, schedule, team };
}

export const planIsEmpty = (p: PitchPlan) => !p.budget && !p.schedule && p.team.length === 0;
