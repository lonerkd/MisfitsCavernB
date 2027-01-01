'use client';

// The script's own history in the editor (BACKLOG 4.12): an autosave when the writer leaves and at most every 15 minutes of
// edits, and a History dialog (from the command palette) listing them with Compare (against the text now) and Restore. Restoring
// saves the current text first, so it can be taken back from the same list. Only people who can write the script have a history:
// the database refuses everyone else, and the panel then says there is none. Named versions and review versions stay where they
// are (locked revisions in the left rail, Share › Review); this is the automatic safety net beside them.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/Confirm';
import { Modal } from '@/components/ui/Modal';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { dueForAutosave, listScriptVersions, saveAutosave, versionSummary, type ScriptVersion } from '@/lib/scriptos/versions';

const DiffModal = lazyPanel(() => import('@/components/editor/DiffModal').then((m) => m.DiffModal), { dialog: true });

/** The palette asks for the dialog with this event (it is the editor's, so it does nothing elsewhere). */
export const OPEN_SCRIPT_HISTORY = 'cavern:script-history';

export function ScriptHistory({ scriptId, content, restore }: { scriptId: string | null; content: string; restore: (text: string) => void }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ScriptVersion[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [comparing, setComparing] = useState<ScriptVersion | null>(null);

  // Autosave. `saved` starts as the text the script had when it opened, so opening and leaving saves nothing.
  const latest = useRef(content);
  useEffect(() => { latest.current = content; }, [content]);
  const saved = useRef<string | null>(null);
  const lastAt = useRef(0);
  const denied = useRef(false);
  useEffect(() => { saved.current = latest.current; lastAt.current = Date.now(); denied.current = false; }, [scriptId]);
  const save = useCallback(async (leaving: boolean) => {
    if (!scriptId || denied.current) return;
    const text = latest.current;
    if (!dueForAutosave({ text, savedText: saved.current, lastAt: lastAt.current, now: Date.now(), leaving })) return;
    saved.current = text;
    lastAt.current = Date.now();
    if (await saveAutosave(scriptId, text) === 'denied') denied.current = true;
  }, [scriptId]);
  useEffect(() => {
    if (!scriptId) return;
    const tick = window.setInterval(() => void save(false), 60_000);
    const leaving = () => void save(true);
    const hidden = () => { if (document.visibilityState === 'hidden') leaving(); };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', leaving);
    return () => { window.clearInterval(tick); document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', leaving); leaving(); };
  }, [scriptId, save]);

  const load = useCallback(async () => {
    if (!scriptId) return;
    setFailed(false);
    try { setRows(await listScriptVersions(scriptId)); } catch { setFailed(true); }
  }, [scriptId]);
  useEffect(() => {
    const onOpen = () => { setOpen(true); setRows(null); void load(); };
    window.addEventListener(OPEN_SCRIPT_HISTORY, onOpen);
    return () => window.removeEventListener(OPEN_SCRIPT_HISTORY, onOpen);
  }, [load]);

  const doRestore = async (v: ScriptVersion) => {
    const ok = await confirm({ title: 'Restore this version?', message: 'The script goes back to this text. The text you have now is saved to History first, so you can bring it back.', confirmLabel: 'Restore' });
    if (!ok) return;
    if (content !== v.content && content.trim()) await saveAutosave(scriptId!, content);
    restore(v.content);
    saved.current = v.content;
    toast('Script restored. The text before is in History.', 'success');
    setOpen(false);
  };

  if (!scriptId || !open) return null;
  return (
    <>
      <Modal title="History" eyebrow="Script" size="md" onClose={() => { setOpen(false); setComparing(null); }}>
        {failed ? (
          <p role="alert">Could not load the history. <Button type="button" variant="ghost" size="sm" onClick={() => void load()}>Try again</Button></p>
        ) : rows === null ? (
          <SkeletonList label="Loading history" rows={3} height={32} />
        ) : rows.length === 0 ? (
          <p>Nothing saved yet. The script is saved here when you leave the editor, and at most every 15 minutes while you write. Only people who can write the script have a history.</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {rows.map((v) => (
              <li key={v.id} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span style={{ minWidth: 0 }}>
                  <strong>{new Date(v.created_at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</strong>
                  {' '}<span>{v.kind === 'named' ? 'Named' : 'Autosave'}: {versionSummary(v)}</span>
                </span>
                <span style={{ display: 'flex', gap: 6 }}>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setComparing(v)}>Compare</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => void doRestore(v)}>Restore</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Modal>
      {comparing && <DiffModal isOpen onClose={() => setComparing(null)} originalText={comparing.content} modifiedText={content} label={`History ${new Date(comparing.created_at).toLocaleString()}`} />}
    </>
  );
}
