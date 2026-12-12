// The words for each notification kind's switch in Settings › Notifications and under "Why this?" (BACKLOG 3.53 slice 5).
// Which kinds have a switch is lib/notifications/prefs.ts (SWITCHABLE_KINDS, ALWAYS_ON_KINDS), which the bell loads on every
// page; this text is loaded only by Settings and by "Why this?". A test keeps the two lists the same.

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

/** The kind's own switch, or null when it has none. */
export const kindSwitch = (type: string): KindSwitch | null => KIND_SWITCHES.find((k) => k.type === type) ?? null;
