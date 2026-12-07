// How often a person's phone buzzes (BACKLOG 3.53, slice 4). Server side only (the push sender). Pure: the sender reads the rows and
// asks here. Two rules, both for the person's sake, neither for ours:
//   a daily cap       at most DAILY_CAP pushes in any 24 hours; the rest stay in the bell and the bell says so;
//   a minimum gap     two pushes are never closer than GAP_MIN_READING minutes, or GAP_MIN_AWAY minutes when it is an hour the person
//                     does not usually read things (learned from their own read_at, in their own time zone).
// A call sheet is never capped or spaced (URGENT_TYPES). Nothing here is shared or aggregated: it only ever reads one person's own rows.
import { isUrgent } from './quiet';

export const DAILY_CAP = 8;
export const GAP_MIN_READING = 5;
export const GAP_MIN_AWAY = 45;
/** Fewer reads than this and there is nothing to learn from: every hour counts as a reading hour. */
export const MIN_READS_TO_LEARN = 10;
/** An hour is a reading hour when at least this share of the person's reads fall in it. */
const READING_HOUR_SHARE = 0.05;

const validZone = (tz: string) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };

/** The hour of the day (0-23) of `at` in `tz`. */
export function hourIn(tz: string, at: Date): number {
  const zone = validZone(tz) ? tz : 'UTC';
  const part = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).formatToParts(at).find((x) => x.type === 'hour');
  return Number(part?.value ?? 0);
}

/** The hours (0-23) in which the person reads, or null when there are too few reads to say. */
export function readingHours(readAts: readonly Date[], tz: string): Set<number> | null {
  if (readAts.length < MIN_READS_TO_LEARN) return null;
  const counts = new Array<number>(24).fill(0);
  for (const d of readAts) counts[hourIn(tz, d)]++;
  const hours = new Set<number>();
  counts.forEach((n, h) => { if (n / readAts.length >= READING_HOUR_SHARE) hours.add(h); });
  return hours;
}

export interface PacingInput {
  type: string;
  now: Date;
  tz: string;
  /** When this person's earlier pushes went out (any time; only the last 24 hours are counted). */
  pushedAt: readonly Date[];
  /** When this person read notifications (the last month or so). */
  readAts: readonly Date[];
}

/** Why this push should stay in the bell, or null to send it. */
export function pushPacing(i: PacingInput): 'capped' | 'gap' | null {
  if (isUrgent(i.type)) return null;
  const dayAgo = i.now.getTime() - 24 * 3600 * 1000;
  const recent = i.pushedAt.map((d) => d.getTime()).filter((t) => t > dayAgo && t <= i.now.getTime());
  if (recent.length >= DAILY_CAP) return 'capped';
  if (!recent.length) return null;
  const hours = readingHours(i.readAts, i.tz);
  const reading = hours === null || hours.has(hourIn(i.tz, i.now));
  const gapMs = (reading ? GAP_MIN_READING : GAP_MIN_AWAY) * 60 * 1000;
  return i.now.getTime() - Math.max(...recent) < gapMs ? 'gap' : null;
}
