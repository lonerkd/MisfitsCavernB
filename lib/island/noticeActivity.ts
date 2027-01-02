// A notification that arrives while the person is in the suite is held on the island for a few seconds, with Open and Dismiss
// (BACKLOG 4.1, "a temporary notification: add a hold time and an action"). The bell owns the notification and decides whether it
// is wanted (the person's switches and muted projects); this only holds it. One at a time: a newer one takes the place of the older,
// and a timer lets it go unless a newer one has replaced it. It uses the island's existing activity layer ('notice', the lowest
// priority), so a call, a recording or an upload is never pushed aside by it.
import { activityStore, type Activity } from './activityStore';

export const NOTICE_ID = 'notice';
/** How long a notice stays on the island when nothing is done with it. */
export const NOTICE_HOLD_MS = 10_000;

export interface NoticeSource { id: string; title: string; body?: string | null; link?: string | null }

/** One line: newlines and runs of spaces in a title become single spaces. */
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

/** The held activity for one notification: its title, its first line as detail, Open when it links somewhere, and Dismiss. */
export function noticeActivity(n: NoticeSource, open: () => void, dismiss: () => void): Activity {
  const body = n.body ? oneLine(n.body).slice(0, 90) : '';
  return {
    id: NOTICE_ID,
    kind: 'notice',
    title: oneLine(n.title).slice(0, 80) || 'New notification',
    ...(body ? { detail: body } : {}),
    tone: 'info',
    controls: [
      ...(n.link ? [{ id: 'open', label: 'Open', run: open }] : []),
      { id: 'dismiss', label: 'Dismiss', run: dismiss },
    ],
  };
}

let held: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
/** When the current hold ends, and what is left while it is paused (the pointer or focus is on the island). */
let endsAt = 0;
let remaining: number | null = null;

/** Let the held notice go (only `id` if given, so an old timer never drops a newer one). */
export function releaseNotice(id?: string, store = activityStore): void {
  if (id !== undefined && held !== id) return;
  if (timer) clearTimeout(timer);
  timer = null;
  held = null;
  remaining = null;
  store.clear(NOTICE_ID);
}

/** The pointer or focus is on the island: stop the clock so a notice being read is not taken away. */
export function pauseNotice(now = Date.now()): void {
  if (held === null || timer === null) return;
  clearTimeout(timer);
  timer = null;
  remaining = Math.max(endsAt - now, 0);
}

/** The pointer and focus are off the island: the notice gets what was left of its hold, at least a second so it is not cut on leaving. */
export function resumeNotice(store = activityStore, now = Date.now()): void {
  if (held === null || remaining === null) return;
  const id = held;
  const ms = Math.max(remaining, 1000);
  remaining = null;
  endsAt = now + ms;
  timer = setTimeout(() => releaseNotice(id, store), ms);
}

/** Hold `n` on the island for `holdMs`. `open` runs on Open (after the notice is let go). */
export function holdNotice(n: NoticeSource, open: () => void, holdMs = NOTICE_HOLD_MS, store = activityStore): void {
  if (timer) clearTimeout(timer);
  held = n.id;
  remaining = null;
  endsAt = Date.now() + holdMs;
  store.set(noticeActivity(n, () => { releaseNotice(n.id, store); open(); }, () => releaseNotice(n.id, store)));
  timer = setTimeout(() => releaseNotice(n.id, store), holdMs);
}
