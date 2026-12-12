'use client';

// Changes made offline (lib/offline/write-queue.ts): the ones still waiting on this device and the ones the server
// refused when they were sent, each with what and why, so nothing a person did offline vanishes without a word.
// A change refused because a newer one was kept can be applied anyway ("Apply mine"), after a confirm.

import React, { useSyncExternalStore } from 'react';
import { WRITES_EVENT, dismissRefused, loadRefused, loadWrites, reapplyRefused, type RefusedWrite } from '@/lib/offline/write-queue';
import { useConfirm } from '@/components/ui/Confirm';
import { useToast } from '@/components/ui/Toast';

const subscribe = (cb: () => void) => {
  window.addEventListener(WRITES_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(WRITES_EVENT, cb); window.removeEventListener('storage', cb); };
};

/** The counts, read as stored text so they are stable between reads. */
export function useOfflineChanges(userId: string | undefined): { waiting: number; refused: RefusedWrite[] } {
  const raw = useSyncExternalStore(
    subscribe,
    () => (userId ? `${loadWrites(userId).length}|${JSON.stringify(loadRefused(userId))}` : '0|[]'),
    () => '0|[]',
  );
  const i = raw.indexOf('|');
  return { waiting: Number(raw.slice(0, i)), refused: JSON.parse(raw.slice(i + 1)) as RefusedWrite[] };
}

const place = (t: string) => t.replace(/^rpc\//, '').replace(/_/g, ' ');
const what = (r: RefusedWrite) => ({ POST: 'Add', PATCH: 'Edit', PUT: 'Save', DELETE: 'Delete' } as Record<string, string>)[r.method] ?? 'Change';

export function OfflineChanges({ userId }: { userId: string }) {
  const { waiting, refused } = useOfflineChanges(userId);
  const confirm = useConfirm();
  const { toast } = useToast();
  const applyMine = async (r: RefusedWrite) => {
    const ok = await confirm({
      title: 'Apply your offline change?',
      message: r.method === 'DELETE'
        ? 'The newer change will be lost and the item deleted, as you did offline.'
        : 'Your offline change will replace the newer one. The newer change will be lost.',
      confirmLabel: 'Apply mine',
    });
    if (!ok) return;
    if (await reapplyRefused(userId, r.at, r.table)) toast(navigator.onLine ? 'Applying your change.' : 'Your change will be applied when the connection is back.', 'info');
    else toast('Could not apply that change again. Try once more in a moment.', 'error');
  };
  const link: React.CSSProperties = { background: 'transparent', border: 'none', color: 'var(--fg-muted)', cursor: 'pointer', fontSize: 12, textDecoration: 'underline' };
  const line: React.CSSProperties = { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: '12px 16px', borderBottom: '1px solid var(--hairline)', fontSize: 13 };
  return (
    <div>
      {waiting > 0 && (
        <div style={line}><span>{waiting} {waiting === 1 ? 'change' : 'changes'} saved on this device, waiting for a connection.</span></div>
      )}
      {refused.map((r) => (
        <div key={`${r.at}-${r.table}-${r.message}`} style={line}>
          <span>
            <strong style={{ fontWeight: 600 }}>{what(r)} in {place(r.table)}</strong> {r.partial ? 'was only partly saved.' : 'couldn’t be saved.'} <span style={{ color: 'var(--fg-muted)' }}>{r.message}</span>
            <span style={{ display: 'block', fontSize: 11, color: 'var(--fg-dim)' }}>Made offline {new Date(r.at).toLocaleString()}</span>
          </span>
          <span style={{ display: 'flex', gap: 12, flexShrink: 0 }}>
            {r.retry && <button type="button" onClick={() => void applyMine(r)} style={link}>Apply mine</button>}
            <button type="button" onClick={() => dismissRefused(userId, r.at, r.table)} aria-label="Dismiss" style={link}>Dismiss</button>
          </span>
        </div>
      ))}
    </div>
  );
}
