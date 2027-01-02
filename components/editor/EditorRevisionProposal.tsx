'use client';

// Right after a lock in the editor, the Revisions panel offers the same "Changes the plan" note that Script revisions offers in
// the Studio (BACKLOG 3.51, slice 20): what the newest lock changed against the one before it, added to the Director's notebook
// only when the person presses the button, and never sent from here. The stored scenes are the editor's own scene index, which the
// scene sync keeps in step with the text, so a lock made straight after adding a scene still names the right ones. A script
// outside a project, one with a single lock, a lock kept only on this device, or a failed read offers nothing (the Studio's
// Script revisions still has the card).
import React, { useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { listRecords, myRecordKinds, upsertRecords, type RecordItem } from '@/lib/supabase/productionRecords';
import { latestRevisionDraft, type StoredSceneLite } from '@/lib/studio/revision-touched';
import { noteForRevision, revisionNoteRecord } from '@/lib/studio/change-impact';
import { PROPOSAL_ADDED, RevisionProposalCard } from '@/components/studio/production/RevisionProposalCard';
import type { Revision } from '@/lib/scriptos/revisions';

interface Read { key: string; notes: RecordItem[]; canWrite: boolean }

export function EditorRevisionProposal({ projectId, scriptId, format, revisions, stored }: {
  projectId: string | null;
  scriptId: string | null;
  format: string | null;
  revisions: Revision[];
  /** The script's stored scenes, in the editor's scene index. */
  stored: StoredSceneLite[];
}) {
  const { toast } = useToast();
  const [read, setRead] = useState<Read | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = revisions.length > 1 ? revisions[revisions.length - 1] : null;
  // A lock the database refused is kept on this device under a local id ("rev-…"); a note tied to it would be lost.
  const latestId = latest && !latest.id.startsWith('rev-') ? latest.id : null;
  const key = projectId && scriptId && latestId ? `${projectId}:${scriptId}:${latestId}` : null;

  useEffect(() => {
    if (!key || !projectId || !scriptId) return;
    let live = true;
    Promise.all([
      listRecords(projectId, 'directorNotes'),
      myRecordKinds(projectId).then((k) => k.has('directorNotes'), () => false),
    ]).then(([notes, canWrite]) => {
      if (live) setRead({ key, notes, canWrite });
    }).catch(() => { if (live) setRead(null); });
    return () => { live = false; };
  }, [key, projectId, scriptId]);

  const mine = read && read.key === key ? read : null;
  const draft = useMemo(() => (mine ? latestRevisionDraft(revisions, stored, format) : null), [mine, revisions, stored, format]);
  if (!mine || !draft || !latestId || !projectId) return null;
  const already = !!noteForRevision(mine.notes as Array<RecordItem & { revision_id?: string | null }>, latestId);

  const add = async () => {
    setBusy(true);
    const record = revisionNoteRecord(draft) as unknown as RecordItem;
    try {
      await upsertRecords(projectId, 'directorNotes', [record]);
      setRead((r) => (r && r.key === mine.key ? { ...r, notes: [...r.notes, record] } : r));
      toast(PROPOSAL_ADDED, 'success');
    } catch (e) {
      toast(e instanceof Error && e.message ? e.message : 'Could not add the note. Check your connection and try again.', 'error');
    } finally { setBusy(false); }
  };

  return <RevisionProposalCard draft={draft} already={already} canWrite={mine.canWrite} busy={busy} onAdd={() => void add()} />;
}
