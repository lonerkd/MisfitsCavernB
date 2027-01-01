// Which notification types a person has switched off, and when their phone may buzz (Settings ›
// Notifications, profiles.notification_prefs). Shared by the bell in the app
// and the push sender on the server — kept free of any client. (Whether a push waits for the morning is lib/notifications/quiet.ts: server only.)

/** Quiet hours: no push to the phone between `start` and `end` (24-hour HH:MM, in `tz`, an IANA zone like America/Toronto). The window may cross midnight. */
export interface QuietHours { on: boolean; start: string; end: string; tz: string }
export const DEFAULT_QUIET_HOURS: QuietHours = { on: false, start: '22:00', end: '07:00', tz: 'UTC' };

/**
 * A switch of its own for each kind the older three switches do not cover (BACKLOG 3.53 slice 5). Stored in
 * `notification_prefs.kinds` as `{ [type]: false }` for a kind switched off; a kind not in the map is on.
 * Four kinds have no switch on purpose (ALWAYS_ON_KINDS): each is about something that waits on the person or where
 * they have to be, so turning it off would lose them work, not noise. Their labels, hints and reasons are in ./kinds.ts,
 * kept out of this file because the bell loads it on every page.
 */
export const SWITCHABLE_KINDS = ['mention', 'task', 'note', 'review', 'signing', 'casting', 'permit', 'call_sheet_stale', 'cut_notes', 'budget', 'budget_changed', 'milestone_near', 'hub'] as const;
export const ALWAYS_ON_KINDS = ['call_sheet', 'crew', 'support', 'report'] as const;
const ALWAYS_ON_SET: ReadonlySet<string> = new Set(ALWAYS_ON_KINDS);
/** Whether a kind has no switch and reaches the person even from a muted project. */
export function isAlwaysOn(type: string): boolean { return ALWAYS_ON_SET.has(type); }
const SWITCHABLE: ReadonlySet<string> = new Set(SWITCHABLE_KINDS);


/** Digest: when on, a normal notification waits in the bell and goes to the phone as ONE push at `at` (24-hour HH:MM, in the quiet-hours zone). A call sheet never waits. */
export interface Digest { on: boolean; at: string }

/** `muted` holds the ids of projects the person muted (BACKLOG 3.53): nothing from them reaches the bell or the phone but an always-on kind. */
/** `email_digest`: one email a day, in the hour after `digest.at` (in the quiet-hours zone), listing what the person has not read yet
 *  (lib/email/digest.ts; off by default, for people who do not use push). */
/** `reading_hour`: when quiet hours end, what they held waits for the first hour the person usually reads things (learned from their own
 *  `read_at`, at most RELEASE_WAIT_MAX_MIN later, lib/notifications/timing.ts releaseWaits). Off sends it as soon as quiet hours end. */
export interface NotificationPrefs { replies: boolean; jobs: boolean; product: boolean; leak_check: boolean; reading_hour: boolean; email_digest: boolean; quiet: QuietHours; digest: Digest; kinds: Record<string, boolean>; muted: string[] }
export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = { replies: true, jobs: true, product: false, leak_check: true, reading_hour: true, email_digest: false, quiet: DEFAULT_QUIET_HOURS, digest: { on: false, at: '08:00' }, kinds: {}, muted: [] };
/** How many projects one account can mute; past it the oldest drop off, so the stored list stays small. */
export const MAX_MUTED = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const HHMM = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;
const validZone = (tz: string) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };

const TYPE_PREF: Record<string, 'replies' | 'jobs' | 'product'> = {
  reply: 'replies', comment: 'replies', job: 'jobs', application: 'jobs', product: 'product',
};

/** One of the older grouped switches that controls this kind, or null when none does. */
export const typeSwitch = (type: string): 'replies' | 'jobs' | 'product' | null => TYPE_PREF[type] ?? null;

export function typeEnabled(type: string, prefs: NotificationPrefs = DEFAULT_NOTIFICATION_PREFS): boolean {
  const key = TYPE_PREF[type];
  if (key) return prefs[key] !== false;
  if (SWITCHABLE.has(type)) return prefs.kinds?.[type] !== false;
  return true;
}

/** Whether one notification reaches the person: its kind is on, and it is not from a project they muted (an always-on kind still is). */
export function notificationWanted(n: { type: string; project_id?: string | null }, prefs: NotificationPrefs = DEFAULT_NOTIFICATION_PREFS): boolean {
  if (!typeEnabled(n.type, prefs)) return false;
  if (n.project_id && !isAlwaysOn(n.type) && (prefs.muted ?? []).includes(n.project_id.toLowerCase())) return false;
  return true;
}

/** The muted list with one project added (newest last, capped) or taken out. */
export function withMuted(muted: readonly string[], projectId: string, on: boolean): string[] {
  const id = projectId.toLowerCase();
  const rest = muted.filter((m) => m !== id);
  return on ? [...rest, id].slice(-MAX_MUTED) : rest;
}

/** A stored prefs value (any shape) over the defaults. Only real booleans for known keys are taken, and a quiet-hours block only when its parts are valid; anything else keeps the default. */
export function readPrefs(stored: unknown): NotificationPrefs {
  const prefs: NotificationPrefs = { ...DEFAULT_NOTIFICATION_PREFS, quiet: { ...DEFAULT_QUIET_HOURS }, digest: { ...DEFAULT_NOTIFICATION_PREFS.digest }, kinds: {}, muted: [] };
  if (!stored || typeof stored !== 'object') return prefs;
  const src = stored as Record<string, unknown>;
  for (const key of ['replies', 'jobs', 'product', 'leak_check', 'reading_hour', 'email_digest'] as const) {
    if (typeof src[key] === 'boolean') prefs[key] = src[key] as boolean;
  }
  // Only a kind that has a switch, and only a real false, is kept: an always-on kind cannot be switched off by a stored value.
  const k = src.kinds;
  if (k && typeof k === 'object' && !Array.isArray(k)) {
    for (const [type, v] of Object.entries(k as Record<string, unknown>)) if (SWITCHABLE.has(type) && v === false) prefs.kinds[type] = false;
  }
  // Only project ids, once each, at most MAX_MUTED (the newest kept).
  if (Array.isArray(src.muted)) {
    const ids = src.muted.filter((m): m is string => typeof m === 'string' && UUID.test(m)).map((m) => m.toLowerCase());
    prefs.muted = [...new Set(ids)].slice(-MAX_MUTED);
  }
  const d = src.digest;
  if (d && typeof d === 'object') {
    const r = d as Record<string, unknown>;
    prefs.digest = { on: r.on === true, at: typeof r.at === 'string' && HHMM.test(r.at) ? r.at : prefs.digest.at };
  }
  const q = src.quiet;
  if (q && typeof q === 'object') {
    const r = q as Record<string, unknown>;
    prefs.quiet = {
      on: r.on === true,
      start: typeof r.start === 'string' && HHMM.test(r.start) ? r.start : DEFAULT_QUIET_HOURS.start,
      end: typeof r.end === 'string' && HHMM.test(r.end) ? r.end : DEFAULT_QUIET_HOURS.end,
      tz: typeof r.tz === 'string' && validZone(r.tz) ? r.tz : DEFAULT_QUIET_HOURS.tz,
    };
  }
  return prefs;
}
