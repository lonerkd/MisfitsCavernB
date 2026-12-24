/**
 * Industry rules as data (BACKLOG 3.79 (d)). The numbers a production tool checks against live here once, with where they come from,
 * so a union deal or a studio can change them in one place and no tool carries its own copy. These are the common defaults of the
 * major guild agreements; a production on different terms overrides them per project (stored in projects.settings.industry_rules).
 */
export const INDUSTRY_RULES = {
  /** Rest between wrap and the next day's call, in hours (SAG-AFTRA and most crew agreements: 10; 12 for some). */
  turnaroundHours: 10,
  /** The first meal break starts no later than this many hours after call (the usual 6-hour rule). */
  mealAfterHours: 6,
  /** Minutes past the meal deadline before a penalty starts. 0: no grace assumed (some crew agreements allow a few minutes). */
  mealPenaltyGraceMinutes: 0,
  /** A penalty unit is each started period of this many minutes past the deadline (the usual half-hour). */
  mealPenaltyPeriodMinutes: 30,
  /**
   * US dollars per unit, per person. A placeholder default (an often-quoted first half-hour figure): many agreements charge
   * more for later half-hours or work from the hourly rate, which is not modelled.
   */
  mealPenaltyAmount: 25,
} as const;

/** The numeric industry rules with widened (non-literal) types, so project overrides can hold any number. */
export type IndustryRules = { [K in keyof typeof INDUSTRY_RULES]: number };

/** Fields a project may override from the guild-agreement defaults. */
export type PartialIndustryRules = Partial<IndustryRules>;

/** Merge project-level overrides with the guild defaults; pass null/undefined to get the unmodified defaults. */
export function effectiveRules(overrides?: PartialIndustryRules | null): IndustryRules {
  if (!overrides) return INDUSTRY_RULES;
  return { ...INDUSTRY_RULES, ...overrides };
}

/** Day-out-of-days codes and what each says, as printed on a DOOD report. */
export const DOOD_CODES: Record<string, string> = {
  SW: 'Start, work',
  W: 'Work',
  WF: 'Work, finish',
  SWF: 'Start, work, finish',
  H: 'Hold',
  R: 'Rehearse',
  T: 'Travel',
  WT: 'Work, travel',
};

/** The codes `doodCode` can derive from a schedule; R, T and WT would need data the schedule does not hold. */
export const DERIVED_DOOD_CODES = ['SW', 'W', 'WF', 'SWF', 'H'] as const;

/**
 * The DOOD code for one day, derived purely from the person's position in the schedule.
 * SW first working day, WF last, SWF single day, W interior, H hold between first and last.
 * R, T and WT require explicit flags not modelled here and are never inferred.
 */
export function doodCode(working: boolean, idx: number, firstIdx: number, lastIdx: number): keyof typeof DOOD_CODES | '' {
  if (!working) return idx > firstIdx && idx < lastIdx ? 'H' : '';
  if (idx === firstIdx && idx === lastIdx) return 'SWF';
  if (idx === firstIdx) return 'SW';
  if (idx === lastIdx) return 'WF';
  return 'W';
}

const toMinutes = (hhmm: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export interface DayTimes { date: string | null | undefined; call: string | null | undefined; wrap: string | null | undefined }

/** A wrap earlier on the clock than the call is after midnight, so it belongs to the next calendar day. */
function wrapAt(d: DayTimes): number | null {
  if (!d.date || !d.wrap) return null;
  const day = Date.parse(`${d.date}T00:00:00Z`);
  const w = toMinutes(d.wrap);
  if (Number.isNaN(day) || w === null) return null;
  const c = d.call ? toMinutes(d.call) : null;
  return day / 60000 + w + (c !== null && w < c ? 1440 : 0);
}

/** Hours of rest between one day's wrap and the next day's call; null when a date or time is missing. */
export function restHours(previous: DayTimes, next: DayTimes): number | null {
  const w = wrapAt(previous);
  if (w === null || !next.date || !next.call) return null;
  const day = Date.parse(`${next.date}T00:00:00Z`);
  const c = toMinutes(next.call);
  if (Number.isNaN(day) || c === null) return null;
  return (day / 60000 + c - w) / 60;
}

export interface TurnaroundCheck { hours: number; short: boolean; required: number }

/** The rest between the two days against the turnaround rule; null when it cannot be worked out. */
export function turnaroundCheck(previous: DayTimes, next: DayTimes, required: number = INDUSTRY_RULES.turnaroundHours): TurnaroundCheck | null {
  const hours = restHours(previous, next);
  return hours === null ? null : { hours, short: hours < required, required };
}

/** "HH:MM" by which the first meal must start, given the general call. */
export function mealDueBy(call: string | null | undefined, afterHours: number = INDUSTRY_RULES.mealAfterHours): string | null {
  const c = call ? toMinutes(call) : null;
  if (c === null) return null;
  const t = (c + afterHours * 60) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** "9 h 30 min" */
export function hoursText(hours: number): string {
  const total = Math.round(hours * 60);
  const h = Math.floor(Math.abs(total) / 60);
  const m = Math.abs(total) % 60;
  return `${total < 0 ? '-' : ''}${h} h${m ? ` ${m} min` : ''}`;
}

export interface MealPenaltyRules { mealAfterHours: number; mealPenaltyGraceMinutes: number; mealPenaltyPeriodMinutes: number; mealPenaltyAmount: number }

export interface MealPenalty {
  minutesLate: number;
  units: number;
  /** What the money is worked out from: per person, per unit. */
  basis: { perUnit: number; periodMinutes: number; graceMinutes: number };
  amountPerPerson: number;
}

/**
 * The first-meal penalty for one person, from the call and the time the meal started (or the wrap, when no meal was had),
 * both "HH:MM"; an end earlier on the clock than the call is after midnight, as with a wrap. Null when either is missing.
 * Within the grace there are no units; past it, units count every started period since the deadline itself.
 */
export function mealPenalty(call: string | null | undefined, end: string | null | undefined, rules: MealPenaltyRules = INDUSTRY_RULES): MealPenalty | null {
  const c = call ? toMinutes(call) : null;
  const e = end ? toMinutes(end) : null;
  if (c === null || e === null) return null;
  const { mealAfterHours, mealPenaltyGraceMinutes: graceMinutes, mealPenaltyPeriodMinutes: periodMinutes, mealPenaltyAmount: perUnit } = rules;
  const minutesLate = Math.max(0, e + (e < c ? 1440 : 0) - (c + mealAfterHours * 60));
  const units = minutesLate > graceMinutes ? Math.ceil(minutesLate / periodMinutes) : 0;
  return { minutesLate, units, basis: { perUnit, periodMinutes, graceMinutes }, amountPerPerson: units * perUnit };
}

/**
 * A set-log stamp as the "HH:MM" it reads on this device, when it falls in the 24 hours from the day's call. A stamp from
 * before the call, or from another day, says nothing about this day's meal: null, as with a missing date or time.
 */
export function stampTime(date: string | null | undefined, call: string | null | undefined, stamp: string | null | undefined): string | null {
  const c = call ? toMinutes(call) : null;
  if (!date || c === null || !stamp) return null;
  const two = (n: number) => String(n).padStart(2, '0');
  const at = new Date(stamp);
  const since = at.getTime() - new Date(`${date}T${two(Math.floor(c / 60))}:${two(c % 60)}:00`).getTime();
  return since >= 0 && since < 1440 * 60_000 ? `${two(at.getHours())}:${two(at.getMinutes())}` : null;
}
