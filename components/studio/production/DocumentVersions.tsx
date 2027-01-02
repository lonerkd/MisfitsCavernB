'use client';

// A document's versions and which one is approved (3.91). Everyone who sees the document sees this list; people who shape
// the project add a version (a label and a link) and remove one; only the owner approves or withdraws one (the owner
// reviews first, owner decision 2026-12-26).

import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useConfirm } from '@/components/ui/Confirm';
import { useLoad } from '@/lib/hooks/useLoad';
import { addDocumentVersion, approveDocumentVersion, listDocumentVersions, removeDocumentVersion, withdrawDocumentVersion } from '@/lib/supabase/document-versions';
import s from '../studio.module.css';

export function DocumentVersions({ documentId, canShape, canApprove = canShape }: { documentId: string; canShape: boolean; canApprove?: boolean }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { data, error, reload } = useLoad(`document-versions:${documentId}`, () => listDocumentVersions(documentId));
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const act = async (run: () => Promise<{ error: string | null }>, fail: string) => {
    if (busy) return;
    setBusy(true);
    const r = await run();
    setBusy(false);
    if (r.error) { toast(`${fail}: ${r.error}`, 'error'); return; }
    reload();
  };

  if (error) return <div className={s.hint} role="alert">Could not load the versions.</div>;
  const versions = data ?? [];
  const approved = versions.find((v) => v.approved_at) ?? null;
  if (!versions.length && !canShape) return null;

  return (
    <div role="group" aria-label="Versions">
      <div className={s.optionName}>Versions</div>
      <div className={s.hint}>{approved ? `Version ${approved.version_no} (${approved.label}) is approved.` : 'No version is approved yet.'} Approval does not change who can see this document.</div>
      <ul style={{ listStyle: 'none', margin: '8px 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {versions.map((v) => (
          <li key={v.id} className={s.row} style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span>
              v{v.version_no} · {v.external_url ? <a href={v.external_url} target="_blank" rel="noreferrer">{v.label}</a> : v.label}
              {v.approved_at && <strong style={{ marginLeft: 8, color: 'var(--ok)' }}>Approved</strong>}
            </span>
            {canShape && (
              <span style={{ display: 'flex', gap: 6, whiteSpace: 'nowrap' }}>
                {canApprove && (v.approved_at
                  ? <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={() => void act(() => withdrawDocumentVersion(v.id), 'Could not withdraw')}>Withdraw</Button>
                  : <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={() => void act(() => approveDocumentVersion(v, approved?.id ?? null), 'Could not approve')}>Approve</Button>)}
                <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={async () => { if (await confirm({ title: `Remove version ${v.version_no}?`, message: 'The version is removed from the list. The document itself stays.', confirmLabel: 'Remove' })) void act(() => removeDocumentVersion(v.id), 'Could not remove'); }}>Remove</Button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {canShape && (
        <form className={s.row} style={{ gap: 6, flexWrap: 'wrap' }} onSubmit={(e) => { e.preventDefault(); void act(async () => { const r = await addDocumentVersion(documentId, label, url); if (!r.error) { setLabel(''); setUrl(''); } return r; }, 'Could not add the version'); }}>
          <Input aria-label="Version label" placeholder="Label, e.g. Director's cut" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={200} />
          <Input aria-label="Version link" placeholder="Link (optional)" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button type="submit" variant="quiet" size="sm" disabled={busy || !label.trim()}>Add version</Button>
        </form>
      )}
    </div>
  );
}
