// Google Meet links in the Cavern: find one in a text (a Lounge message, an audition day's notes, a meeting's card), and read who
// joined a call from the Meet REST API's conference records. The Lounge is where a call is shared; a Lounge message is mirrored to
// a channel's Discord webhook, so Meet, the Lounge and Discord carry the same link (owner, 2026-12-26).
// Pure: no network, no secrets.

/** A Meet meeting link as Google makes it: https://meet.google.com/abc-defg-hij. */
const MEET = /https:\/\/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})(?![a-z0-9-])/;

/** The first Meet link in a text, or null. */
export function meetLinkIn(text: string | null | undefined): string | null {
  const m = MEET.exec(text ?? '');
  return m ? `https://meet.google.com/${m[1]}` : null;
}

/** A Meet link's meeting code (abc-defg-hij), or null when it is not a Meet link. */
export function meetCode(link: string | null | undefined): string | null {
  return MEET.exec(link ?? '')?.[1] ?? null;
}

export const isMeetCode = (v: unknown): v is string => typeof v === 'string' && /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(v);

export interface Attendee { name: string; kind: 'account' | 'guest' | 'phone'; joined: string | null; left: string | null }
export interface MeetCall { start: string | null; end: string | null; people: Attendee[] }

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** One conference record's participants (`conferenceRecords.participants.list`), earliest first, named as Meet shows them. */
export function readParticipants(body: unknown): Attendee[] {
  const list = (body as { participants?: unknown[] } | null)?.participants;
  if (!Array.isArray(list)) return [];
  const out: Attendee[] = [];
  for (const p of list) {
    const r = p as { signedinUser?: { displayName?: unknown }; anonymousUser?: { displayName?: unknown }; phoneUser?: { displayName?: unknown }; earliestStartTime?: unknown; latestEndTime?: unknown };
    const [name, kind] = r.signedinUser ? [str(r.signedinUser.displayName), 'account' as const]
      : r.anonymousUser ? [str(r.anonymousUser.displayName), 'guest' as const]
      : r.phoneUser ? [str(r.phoneUser.displayName), 'phone' as const] : [null, 'guest' as const];
    out.push({ name: (name ?? 'Someone').slice(0, 80), kind, joined: str(r.earliestStartTime), left: str(r.latestEndTime) });
  }
  return out.sort((a, b) => (a.joined ?? '').localeCompare(b.joined ?? ''));
}

/** The conference records of one meeting (`conferenceRecords.list`), newest first: their ids and times. */
export function readRecords(body: unknown): Array<{ name: string; start: string | null; end: string | null }> {
  const list = (body as { conferenceRecords?: unknown[] } | null)?.conferenceRecords;
  if (!Array.isArray(list)) return [];
  return list
    .map((c) => c as { name?: unknown; startTime?: unknown; endTime?: unknown })
    .filter((c): c is { name: string; startTime?: unknown; endTime?: unknown } => typeof c.name === 'string' && /^conferenceRecords\/[A-Za-z0-9_-]+$/.test(c.name))
    .map((c) => ({ name: c.name, start: str(c.startTime), end: str(c.endTime) }))
    .sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''));
}

/** A one-line summary of who joined, for the Lounge: "Who joined the Meet on Dec 26: Ana, Bo and 2 guests." */
export function attendanceLine(calls: MeetCall[], when: (iso: string) => string): string {
  if (calls.length === 0) return 'Nobody has joined this Meet yet.';
  const call = calls[0];
  const named = [...new Set(call.people.filter((p) => p.kind !== 'guest' || p.name !== 'Someone').map((p) => p.name))];
  const unnamed = call.people.filter((p) => p.kind === 'guest' && p.name === 'Someone').length;
  const parts = [...named.slice(0, 12), ...(named.length > 12 ? [`${named.length - 12} more`] : []), ...(unnamed ? [`${unnamed} guest${unnamed === 1 ? '' : 's'}`] : [])];
  const list = parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `Who joined the Meet${call.start ? ` on ${when(call.start)}` : ''}: ${list || 'nobody'}.`;
}
