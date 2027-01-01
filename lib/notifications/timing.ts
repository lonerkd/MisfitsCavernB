// How often a person's phone buzzes (BACKLOG 3.53, slice 4). Server side only (the push sender). Pure: the sender reads the rows and
// asks here. Two rules, both for the person's sake, neither for ours:
//   a daily cap       at most DAILY_CAP pushes in any 24 hours; the rest stay in the bell and the bell says so;
//   a minimum gap     two pushes are never closer than GAP_MIN_READING minutes, or GAP_MIN_AWAY minutes when it is an hour the person
//                     does not usually read things (learned from their own read_at, in their own time zone).
// A call sheet is never capped or spaced (URGENT_TYPES). Nothing here is shared or aggregated: it only ever reads one person's own rows.
import type { NotificationPrefs } from './prefs';
import { isUrgent, minutesSinceQuietEnd } from './quiet';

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

/** How long, at most, what quiet hours held waits after they end for the person's usual reading hour. */
export const RELEASE_WAIT_MAX_MIN = 120;

/** Should what quiet hours held keep waiting instead of going out now (BACKLOG 3.53, the send time from the hour the person reads)?
 *  Only just after quiet hours end, only when the person left "when I usually read" on and there are enough of their own reads to learn
 *  from, and only when one of their reading hours comes before the wait runs out: otherwise it goes now, as before. Never more than
 *  RELEASE_WAIT_MAX_MIN after the end. The held-push worker asks every five minutes, so the first ask inside a reading hour sends it. */
export function releaseWaits(prefs: NotificationPrefs, readAts: readonly Date[], now: Date): boolean {
  if (!prefs.reading_hour) return false;
  const since = minutesSinceQuietEnd(prefs.quiet, now);
  if (since === null || since >= RELEASE_WAIT_MAX_MIN) return false;
  const tz = prefs.quiet.tz;
  const hours = readingHours(readAts, tz);
  if (!hours || hours.has(hourIn(tz, now))) return false;
  // Is a reading hour still to come inside the wait? Looked at in five-minute steps, the worker's own (a zone may be offset by a half hour).
  const left = RELEASE_WAIT_MAX_MIN - since;
  for (let m = 5; m < left; m += 5) {
    if (hours.has(hourIn(tz, new Date(now.getTime() + m * 60 * 1000)))) return true;
  }
  return false;
}
