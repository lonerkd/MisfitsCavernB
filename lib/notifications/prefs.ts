// Which notification types a person has switched off, and when their phone may buzz (Settings ›
// Notifications, profiles.notification_prefs). Shared by the bell in the app
// and the push sender on the server — kept free of any client. (Whether a push waits for the morning is lib/notifications/quiet.ts: server only.)

/** Quiet hours: no push to the phone between `start` and `end` (24-hour HH:MM, in `tz`, an IANA zone like America/Toronto). The window may cross midnight. */
export interface QuietHours { on: boolean; start: string; end: string; tz: string }
export const DEFAULT_QUIET_HOURS: QuietHours = { on: false, start: '22:00', end: '07:00', tz: 'UTC' };

/**
 * A switch of its own for each kind the older three switches do not cover (BACKLOG 3.53 slice 5). Stored in
 * `notification_prefs.kinds` as `{ [type]: false }` for a kind switched off; a kind not in the map is on.
 * Four kinds have no switch on purpose (ALWAYS_ON): each is about something that waits on the person or where
 * they have to be, so turning it off would lose them work, not noise.
 */
export interface KindSwitch { type: string; label: string; hint: string; group: 'people' | 'project' | 'alerts' | 'account' }
export const KIND_SWITCHES: readonly KindSwitch[] = [
  { type: 'mention', label: 'Mentions', hint: 'Someone writes your @name in a Lounge channel or a project task.', group: 'people' },
  { type: 'task', label: 'Tasks given to you', hint: 'A task on a project is assigned to you.', group: 'project' },
  { type: 'note', label: 'Shared notes', hint: 'Someone adds a shared note on a project you are part of.', group: 'project' },
  { type: 'review', label: 'Review comments', hint: 'A comment or decision on a version you made, or on a project you own.', group: 'project' },
  { type: 'signing', label: 'Signing answers', hint: 'Someone answers a signing request on your project.', group: 'project' },
  { type: 'casting', label: 'Audition times', hint: 'You are given an audition time on a project.', group: 'project' },
  { type: 'permit', label: 'Permit still open', hint: 'A shoot in the next three days is at a place whose permit is not cleared.', group: 'alerts' },
  { type: 'call_sheet_stale', label: 'Call sheet changed', hint: 'An issued call sheet for a shoot in the next few days changed after it went out.', group: 'alerts' },
  { type: 'cut_notes', label: 'Edit notes before lock', hint: 'Picture lock is due within a few days and edit notes are still open.', group: 'alerts' },
  { type: 'budget', label: 'Over budget', hint: 'Spend passes the planned budget.', group: 'alerts' },
  { type: 'budget_changed', label: 'Budget changed since approval', hint: 'A budget you approved has a different total or number of lines.', group: 'alerts' },
  { type: 'milestone_near', label: 'One step from done', hint: 'A step on the Path has one thing left: the last location, permit or role.', group: 'alerts' },
  { type: 'hub', label: 'Announcements', hint: 'Posts from Misfits Cavern that go to every account.', group: 'account' },
];
/** Kinds with no switch, and why (shown under "Why this?"). */
export const ALWAYS_ON: Readonly<Record<string, string>> = {
  call_sheet: 'A call sheet always reaches you, because it says where and when you are working.',
  crew: 'Crew invitations and access requests always reach you, because they wait on your answer.',
  support: 'Support messages always reach you, because they are about a case you opened or handle.',
  report: 'The outcome of a report always reaches you, because you asked for the review.',
};
const SWITCHABLE = new Set(KIND_SWITCHES.map((k) => k.type));

export interface NotificationPrefs { replies: boolean; jobs: boolean; product: boolean; leak_check: boolean; quiet: QuietHours; kinds: Record<string, boolean> }
export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = { replies: true, jobs: true, product: false, leak_check: true, quiet: DEFAULT_QUIET_HOURS, kinds: {} };

const HHMM = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;
const validZone = (tz: string) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; } };

const TYPE_PREF: Record<string, 'replies' | 'jobs' | 'product'> = {
  reply: 'replies', comment: 'replies', job: 'jobs', application: 'jobs', product: 'product',
};

/** One of the older grouped switches that controls this kind, or null when none does. */
export const typeSwitch = (type: string): 'replies' | 'jobs' | 'product' | null => TYPE_PREF[type] ?? null;

/** The kind's own switch (KIND_SWITCHES), or null when it has none. */
export const kindSwitch = (type: string): KindSwitch | null => KIND_SWITCHES.find((k) => k.type === type) ?? null;

export function typeEnabled(type: string, prefs: NotificationPrefs = DEFAULT_NOTIFICATION_PREFS): boolean {
  const key = TYPE_PREF[type];
  if (key) return prefs[key] !== false;
  if (SWITCHABLE.has(type)) return prefs.kinds?.[type] !== false;
  return true;
}

/** A stored prefs value (any shape) over the defaults. Only real booleans for known keys are taken, and a quiet-hours block only when its parts are valid; anything else keeps the default. */
export function readPrefs(stored: unknown): NotificationPrefs {
  const prefs: NotificationPrefs = { ...DEFAULT_NOTIFICATION_PREFS, quiet: { ...DEFAULT_QUIET_HOURS }, kinds: {} };
  if (!stored || typeof stored !== 'object') return prefs;
  const src = stored as Record<string, unknown>;
  for (const key of ['replies', 'jobs', 'product', 'leak_check'] as const) {
    if (typeof src[key] === 'boolean') prefs[key] = src[key] as boolean;
  }
  // Only a kind that has a switch, and only a real false, is kept: an always-on kind cannot be switched off by a stored value.
  const k = src.kinds;
  if (k && typeof k === 'object' && !Array.isArray(k)) {
    for (const [type, v] of Object.entries(k as Record<string, unknown>)) if (SWITCHABLE.has(type) && v === false) prefs.kinds[type] = false;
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
