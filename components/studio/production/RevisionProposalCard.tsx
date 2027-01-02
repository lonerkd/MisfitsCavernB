'use client';

// What the latest locked revision changes, and the "Changes the plan" note it proposes (BACKLOG 3.51, slice 20). One card for
// every place that offers it: Script revisions in the Studio, and the editor's Revisions panel right after a lock. The note is
// written only when the person presses the button, and it is never sent: it waits in the Director's notebook.
import React from 'react';
import { Button } from '@/components/ui/Button';
import type { RevisionNoteDraft } from '@/lib/studio/change-impact';
import s from '../studio.module.css';

export const PROPOSAL_ADDED = 'Added to the Director’s notebook. Send it from there when you are ready.';

export function RevisionProposalCard({ draft, already, canWrite, busy = false, onAdd }: {
  draft: RevisionNoteDraft;
  already: boolean;
  canWrite: boolean;
  busy?: boolean;
  onAdd: () => void;
}) {
  return (
    <section className={s.panel} style={{ padding: 12 }} data-testid="revision-proposal" aria-label="What the latest revision changes">
      <p style={{ fontWeight: 600, margin: 0 }}>{draft.title}</p>
      <pre className={s.hint} style={{ whiteSpace: 'pre-wrap', margin: '6px 0 0', font: 'inherit' }}>{draft.notes}</pre>
      {already ? (
        <p className={s.hint} style={{ marginTop: 8 }}>Already in the Director’s notebook.</p>
      ) : canWrite ? (
        <div style={{ marginTop: 8 }}><Button size="sm" onClick={onAdd} disabled={busy}>Add as a “Changes the plan” note</Button></div>
      ) : null}
    </section>
  );
}
