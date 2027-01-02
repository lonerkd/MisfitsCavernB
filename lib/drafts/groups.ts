// How the Drafts page groups and words a person's sandboxes (BACKLOG 3.88 slice 17). Pure.
import type { DraftItem } from './api';

const LIVE = new Set(['open', 'in_review']);

/** Your drafts (yours, not an agent's), your agents' drafts, and others' drafts shared with you. Live ones only. */
export function groupDrafts(items: readonly DraftItem[], me: string | null) {
  const live = items.filter((s) => LIVE.has(s.state));
  return {
    mine: live.filter((s) => s.owner_id === me && !s.agent_id),
    agents: live.filter((s) => s.owner_id === me && !!s.agent_id),
    shared: live.filter((s) => s.owner_id !== me && (s.shared || s.state === 'in_review')),
    /** Whether the person has no draft of their own here (the words on what a draft is show). A one-press change's
     *  sandbox, named `quick`, is not a draft. */
    firstRun: !live.some((s) => s.owner_id === me && !s.agent_id && s.name !== 'quick'),
  };
}

export function stateWords(s: Pick<DraftItem, 'state' | 'shared'>): string {
  if (s.state === 'in_review') return 'Waiting for review';
  if (s.state === 'merged') return 'Applied';
  if (s.state === 'rejected') return 'Turned down';
  if (s.state === 'open') return s.shared ? 'Shared' : 'Private';
  return 'Closed';
}

export function countWords(c: DraftItem['counts']): string {
  const n = c.staged + c.conflict;
  const base = `${n} change${n === 1 ? '' : 's'}`;
  return c.conflict ? `${base}, ${c.conflict} need${c.conflict === 1 ? 's' : ''} attention` : base;
}

/** "Kept until 8 Jan unless you change it", in the reader's own calendar. */
export function expiryWords(expiresAt: string, locale?: string): string {
  const d = new Date(expiresAt);
  return `Kept until ${d.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} unless you change it`;
}
