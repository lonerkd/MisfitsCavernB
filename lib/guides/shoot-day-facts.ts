// What the Guide's shoot-day steps read ("Check your call sheet", "Log your hours", "Back up every card, twice"): the day that
// matters now, not the project's whole history. A sheet acknowledged in week one does not tick "Check your call sheet" for
// tomorrow's day, and hours or cards logged on day one do not tick the steps once day five has been shot. Pure: the reads are
// in `lib/supabase/progress.ts`, tests read this.
import { offloadsOn } from '@/lib/studio/day-path';

export interface GuideSheet { id: string; shoot_date: string | null; version: number }
export interface GuideAck { call_sheet_id: string; version: number }

export interface GuideDayInput {
  /** Today on this device, YYYY-MM-DD. */
  today: string;
  /** The project's shoot-day dates (from the schedule and the call sheets); undated days are left out. */
  dayDates: Array<string | null>;
  /** Issued call sheets (version above 0). */
  sheets: GuideSheet[];
  /** The viewer's acknowledgements. */
  acks: GuideAck[];
  /** The viewer's timesheet rows. */
  hours: Array<{ work_date: string | null }>;
  /** The card offload records, as stored. */
  offloads: Array<Record<string, unknown>>;
}

export interface GuideDayFacts { offloads: number; offloads_pending: number; my_sheets_seen: number; my_hours: number }

/** The last shoot day on or before today: the day whose hours and cards are due. Null before the shoot. */
export function lastShotDay(dates: Array<string | null>, today: string): string | null {
  let best: string | null = null;
  for (const d of dates) if (d && d <= today && (!best || d > best)) best = d;
  return best;
}

/**
 * The call sheet the viewer should have read: the sheet of the next day on or after today, or, once the shoot is over, the
 * last one. Undated sheets count only when no sheet carries a date (then the last issued one).
 */
export function sheetThatCounts(sheets: GuideSheet[], today: string): GuideSheet | null {
  const dated = sheets.filter((s) => !!s.shoot_date);
  if (!dated.length) return sheets.length ? sheets[sheets.length - 1] : null;
  const ahead = dated.filter((s) => (s.shoot_date as string) >= today)
    .sort((a, b) => (a.shoot_date as string).localeCompare(b.shoot_date as string));
  if (ahead.length) return ahead[0];
  return dated.sort((a, b) => (b.shoot_date as string).localeCompare(a.shoot_date as string))[0];
}

export function guideDayFacts(input: GuideDayInput): GuideDayFacts {
  const sheet = sheetThatCounts(input.sheets, input.today);
  // A re-issued sheet must be acknowledged again: the acknowledgement counts only for the version the crew has now.
  const seen = !!sheet && input.acks.some((a) => a.call_sheet_id === sheet.id && a.version === sheet.version);
  const day = lastShotDay([...input.dayDates, ...input.sheets.map((s) => s.shoot_date)], input.today);
  // Before the first dated day has been shot, nothing can be due for a day: count everything logged, as before.
  const cards = day ? offloadsOn(input.offloads, day) : offloadsOn(input.offloads, null);
  const hours = day ? input.hours.filter((h) => h.work_date === day).length : input.hours.length;
  return { offloads: cards.total, offloads_pending: cards.pending, my_sheets_seen: seen ? 1 : 0, my_hours: hours };
}
