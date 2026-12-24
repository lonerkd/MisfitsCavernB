/**
 * Industry rules as data (BACKLOG 3.79 (d)). The numbers a production tool checks against live here once, with where they come from,
 * so a union deal or a studio can change them in one place and no tool carries its own copy. These are the common defaults of the
 * major guild agreements; a production on different terms overrides them (a later slice stores the overrides per project).
 */
export const INDUSTRY_RULES = {
  /** Rest between wrap and the next day's call, in hours (SAG-AFTRA and most crew agreements: 10; 12 for some). */
  turnaroundHours: 10,
  /** The first meal break starts no later than this many hours after call (the usual 6-hour rule). */
  mealAfterHours: 6,
} as const;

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
