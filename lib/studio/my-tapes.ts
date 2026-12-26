// A performer's own casting tapes, as My calls shows them (build pack slice 18, "Your tapes"). Pure.
// The status words follow casting_tape_submissions_status_check exactly: new, accepted, dismissed.

export type TapeStatus = 'new' | 'accepted' | 'dismissed';

export interface MyTape {
  id: string;
  project_id: string;
  character_name: string;
  status: string;
  created_at: string;
}

/** What the performer reads for a tape's status. An unknown value reads as sent, never as a decision. */
export function tapeStatusWords(status: string): string {
  if (status === 'accepted') return 'On their shortlist';
  if (status === 'dismissed') return 'Not this time';
  return 'Sent';
}

/** A tape can be withdrawn only while the team has not decided on it (the delete policy allows the submitter then). */
export function canWithdraw(tape: Pick<MyTape, 'status'>): boolean {
  return tape.status === 'new';
}

/** Newest first, at most 20, each with the project's title or "A project" when the person cannot read it. */
export function myTapeRows(tapes: readonly MyTape[], titles: ReadonlyMap<string, string>, limit = 20) {
  return [...tapes]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit)
    .map((t) => ({
      id: t.id,
      role: t.character_name,
      project: titles.get(t.project_id) ?? 'A project',
      sentAt: t.created_at,
      status: tapeStatusWords(t.status),
      canWithdraw: canWithdraw(t),
    }));
}
