'use client';

// Right after a lock in the editor, the Revisions panel offers the same "Changes the plan" note that Script revisions offers in
// the Studio (BACKLOG 3.51, slice 20): what the newest lock changed against the one before it, added to the Director's notebook
// only when the person presses the button, and never sent from here. A script outside a project, or one with a single lock,
// offers nothing; so does a failed read (the Studio's Script revisions still has the card).
import React, { useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { studio } from '@/lib/studio';
import { listRecords, myRecordKinds, upsertRecords, type RecordItem } from '@/lib/supabase/productionRecords';
import { latestRevisionDraft, type StoredSceneLite } from '@/lib/studio/revision-touched';
import { noteForRevision, revisionNoteRecord } from '@/lib/studio/change-impact';
import { PROPOSAL_ADDED, RevisionProposalCard } from '@/components/studio/production/RevisionProposalCard';
import type { Revision } from '@/lib/scriptos/revisions';

interface Read { key: string; stored: StoredSceneLite[]; notes: RecordItem[]; canWrite: boolean }

export function EditorRevisionProposal({ projectId, scriptId, format, revisions }: {
  projectId: string | null;
  scriptId: string | null;
  format: string | null;
  revisions: Revision[];
}) {
  const { toast } = useToast();
  const [read, setRead] = useState<Read | null>(null);
  const [busy, setBusy] = useState(false);
  const latestId = revisions.length > 1 ? revisions[revisions.length - 1].id : null;
  const key = projectId && scriptId && latestId ? `${projectId}:${scriptId}:${latestId}` : null;

  useEffect(() => {
    if (!key || !projectId || !scriptId) return;
    let live = true;
    Promise.all([
      studio.listScenes(scriptId),
      listRecords(projectId, 'directorNotes'),
      myRecordKinds(projectId).then((k) => k.has('directorNotes'), () => false),
    ]).then(([scenes, notes, canWrite]) => {
      if (live) setRead({ key, stored: scenes.map((r) => ({ id: r.id, ordinal: r.ordinal ?? 0, scene_number: r.scene_number, heading: r.heading })), notes, canWrite });
    }).catch(() => { if (live) setRead(null); });
    return () => { live = false; };
  }, [key, projectId, scriptId]);

  const mine = read && read.key === key ? read : null;
  const draft = useMemo(() => (mine ? latestRevisionDraft(revisions, mine.stored, format) : null), [mine, revisions, format]);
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
