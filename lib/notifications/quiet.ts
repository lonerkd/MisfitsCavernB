// Deciding whether a push waits for the morning. Server side only (the push sender): kept out of prefs.ts so the pages that read a
// person's prefs (the bell, Settings) do not carry it in their bundle.
import type { NotificationPrefs, QuietHours } from './prefs';

/** The kinds worth waking someone for: a call sheet issued or changed for a shoot that is coming. Everything else waits in the bell. */
export const URGENT_TYPES: readonly string[] = ['call_sheet'];
export const isUrgent = (type: string) => URGENT_TYPES.includes(type);

const HHMM = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;
const minutes = (hhmm: string) => { const m = HHMM.exec(hhmm); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const validZone = (tz: string) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };

/** Minutes since midnight for `now` in `tz`. */
function minutesIn(tz: string, now: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const h = Number(parts.find((x) => x.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((x) => x.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}

/** Is `now` inside the person's quiet hours? Off, a window that is not valid, or start = end, means never.
 *  Its SQL twin, `internal.in_quiet_hours`, lets the held-push worker skip a person still asleep: change both together (push.test.ts compares them). */
export function inQuietHours(q: QuietHours, now: Date = new Date()): boolean {
  if (!q.on) return false;
  const a = minutes(q.start);
  const b = minutes(q.end);
  if (a == null || b == null || a === b || !validZone(q.tz)) return false;
  const at = minutesIn(q.tz, now);
  return a < b ? at >= a && at < b : at >= a || at < b;
}

/** Minutes since the person's quiet hours last ended (0 to 1439), or null when quiet hours are off or not valid (nothing ended). */
export function minutesSinceQuietEnd(q: QuietHours, now: Date = new Date()): number | null {
  if (!q.on) return null;
  const a = minutes(q.start);
  const b = minutes(q.end);
  if (a == null || b == null || a === b || !validZone(q.tz)) return null;
  return (minutesIn(q.tz, now) - b + 1440) % 1440;
}

/** Should this notification wait in the bell instead of reaching the phone now? Only a non-urgent one, during quiet hours. */
export function holdPush(type: string, prefs: NotificationPrefs, now: Date = new Date()): boolean {
  return !isUrgent(type) && inQuietHours(prefs.quiet, now);
}

/** A zone the database reads the same way: an Area/City name or UTC (internal.email_digest_due's rule). */
const SQL_ZONE = /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$/;

/** Is `now` in the hour after the person's digest time (their zone, UTC when the zone cannot be read; `sqlZones` also takes a
 *  one-word name like Japan as UTC, as the database does, so the worker and the app agree on the hour). */
function inHourAfterDigestTime(prefs: NotificationPrefs, now: Date, sqlZones = false): boolean {
  const a = minutes(prefs.digest.at);
  if (a == null) return false;
  const readable = validZone(prefs.quiet.tz) && (!sqlZones || prefs.quiet.tz === 'UTC' || SQL_ZONE.test(prefs.quiet.tz));
  const tz = readable ? prefs.quiet.tz : 'UTC';
  return (minutesIn(tz, now) - a + 1440) % 1440 < 60;
}

/** Is `now` in the hour after the person's digest time (their zone)? The worker asks every five minutes, so one ask lands in it. */
export function inDigestWindow(prefs: NotificationPrefs, now: Date = new Date()): boolean {
  return prefs.digest.on && inHourAfterDigestTime(prefs, now);
}

/** Is the daily email summary due: switched on, and `now` in the hour after the digest time? Its SQL twin is `internal.email_digest_due`
 *  (tests/integration/notification-email.test.ts compares them): change both together. */
export function inEmailWindow(prefs: NotificationPrefs, now: Date = new Date()): boolean {
  return prefs.email_digest && inHourAfterDigestTime(prefs, now, true);
}

/** Why a push waits in the bell, or null to send it now. Quiet hours first; then the digest (everything normal waits for its time). */
export function heldReason(type: string, prefs: NotificationPrefs, now: Date = new Date()): 'quiet-hours' | 'digest' | null {
  if (isUrgent(type)) return null;
  if (inQuietHours(prefs.quiet, now)) return 'quiet-hours';
  return prefs.digest.on ? 'digest' : null;
}
