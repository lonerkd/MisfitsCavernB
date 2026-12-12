// "Why this?" under a notification (BACKLOG 3.53): what sends that kind, and which setting controls it. Built from the row's type and
// from what the writers of each type really do (the database triggers and functions, and lib/supabase). Nothing is guessed about the
// person: a type this file does not know is said to be unknown. The switches are the ones in lib/notifications/prefs.ts.
import { ALWAYS_ON, kindSwitch } from './kinds';
import { typeSwitch } from './prefs';
import { isUrgent } from './quiet';

const SENT_WHEN: Record<string, string> = {
  reply: 'Someone sent you a direct message, or replied in a thread you started in the Lounge.',
  mention: 'Someone wrote your @name in a Lounge channel or a project task.',
  task: 'A task on a project was assigned to you.',
  casting: 'You were given an audition time on a project.',
  call_sheet: 'A call sheet you are on was issued, or its reminder went out.',
  application: 'It is about a job application: one sent to your posting, or an answer to yours.',
  hub: 'Misfits Cavern posted an announcement, which goes to every account.',
  support: 'There is a new message on a support case you opened, or one you handle as an admin.',
  review: 'There is a review comment or decision on a version you made, or on a project you own.',
  signing: 'Someone answered a signing request on your project.',
  note: 'Someone added a shared note on a project you are part of.',
  crew: 'It is about a crew: an invitation, an answer to one, or a request about access.',
  budget: 'Spend passed the planned budget on a project you own or whose budget you can edit.',
  permit: 'A shoot is coming at a location whose permit is still open. It goes to the project owner and leads.',
  call_sheet_stale: 'An issued call sheet for a shoot in the next few days has changed since it went out. It goes to the project owner, leads and whoever issued it.',
  cut_notes: 'A post step that locks the edit is due within a few days and edit notes are still open. It goes to the project owner and leads.',
  budget_changed: 'A budget you approved has a different total or number of lines now. It goes to the project owner.',
  milestone_near: 'A step on the Path is one thing from done: the last location to confirm, the last permit to clear, or the last role to cast. It goes to the project owner and leads.',
  report: 'Something you reported was reviewed.',
};

const SWITCH_NAME = { replies: 'Replies', jobs: 'Jobs', product: 'Product news' } as const;

export function whyThis(type: string): string {
  const sent = SENT_WHEN[type] ?? `This is a "${type}" notification.`;
  const key = typeSwitch(type);
  const own = kindSwitch(type);
  const control = key
    ? `The "${SWITCH_NAME[key]}" switch in Settings, under Notifications, controls it.`
    : own
      ? `The "${own.label}" switch in Settings, under Notifications, turns it off.`
      : ALWAYS_ON[type] ?? 'No switch in Settings turns this kind off.';
  const quiet = isUrgent(type) ? 'Quiet hours, the daily limit and the gap between pushes never hold its push.' : 'Quiet hours, if you set them, hold its push to your phone, and so do the daily limit and the gap between pushes.';
  return `${sent} ${control} ${quiet}`;
}
