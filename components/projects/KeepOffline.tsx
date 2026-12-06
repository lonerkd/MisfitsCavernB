'use client';

// "Keep offline" on the project page (wishlist 4.13): copy the project's scripts, its shoot day and the pages that open
// them onto this device, so a writer on a plane or a crew in a basement can open and work on it with no signal. Pressing
// it again refreshes the copy. The work is `lib/offline/keep.ts`, loaded on the first press.

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { CloudDownload, Check } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { useNow } from '@/lib/hooks/useNow';
import { KEPT_EVENT, keptKey, type KeptRecord } from '@/lib/offline/kept-record';

const ago = (iso: string, now: number): string => {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `${h} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const subscribeOnline = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
};

const subscribeKept = (cb: () => void) => {
  window.addEventListener('storage', cb);
  window.addEventListener(KEPT_EVENT, cb);
  return () => { window.removeEventListener('storage', cb); window.removeEventListener(KEPT_EVENT, cb); };
};

export function summarize(r: KeptRecord): string {
  const parts = [`${r.scripts} script${r.scripts === 1 ? '' : 's'}`];
  if (r.day) parts.push('the shoot day');
  parts.push(`${r.pages} page${r.pages === 1 ? '' : 's'}`);
  const missed = r.pagesFailed ? ` ${r.pagesFailed} page${r.pagesFailed === 1 ? '' : 's'} could not be kept; they open offline once visited.` : '';
  const files = r.filesFailed ? ` ${r.filesFailed} file${r.filesFailed === 1 ? '' : 's'} of the app could not be stored; keep it again before going offline.` : '';
  return `Kept on this device: ${parts.join(', ')}.${missed}${files}`;
}

export function KeepOffline({ projectId, userId }: { projectId: string; userId: string }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  // The record is read as its stored text (stable between reads), so the server render and the first client render agree.
  const raw = useSyncExternalStore(subscribeKept, () => { try { return localStorage.getItem(keptKey(projectId, userId)); } catch { return null; } }, () => null);
  const kept = useMemo<KeptRecord | null>(() => { try { return raw ? JSON.parse(raw) as KeptRecord : null; } catch { return null; } }, [raw]);
  const [busy, setBusy] = useState(false);
  // A copy made since this rendered reads "just now"; an older one its age.
  const now = useNow();

  const keep = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // The keeping code (scripts, the On set snapshot, the worker) loads only when asked for.
      const { keepProjectNow } = await import('@/lib/offline/keep');
      const r = await keepProjectNow(projectId, userId);
      toast(summarize(r), r.pagesFailed || r.filesFailed ? 'info' : 'success');
    } catch (e) {
      toast(`Could not keep this project offline: ${(e as Error).message}`, 'error');
    } finally { setBusy(false); }
  };

  const forget = async () => {
    if (!(await confirm({ title: 'Remove the offline copy?', message: 'The shoot day saved on this device is removed. Your scripts stay in the editor, and you can keep the project again any time.', confirmLabel: 'Remove', danger: true }))) return;
    const { forgetKept } = await import('@/lib/offline/keep');
    forgetKept(projectId, userId);
    toast('The offline copy was removed from this device.', 'success');
  };

  const label = busy ? 'Keeping…' : kept ? `Kept offline · ${ago(kept.savedAt, now)}` : 'Keep offline';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
    <button
      type="button" onClick={keep} disabled={busy || !online}
      title={!online ? 'Connect to keep or refresh the offline copy.' : kept ? `${summarize(kept)} Press to refresh the copy.` : 'Copy this project’s scripts, shoot day and pages to this device, to open and work on with no signal.'}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '6px 12px', borderRadius: 9999, border: '1px solid rgba(var(--ink-rgb), 0.12)', background: 'transparent', color: 'var(--fg-strong)', cursor: busy || !online ? 'default' : 'pointer', opacity: !online && !kept ? 0.6 : 1 }}
    >
      {kept && !busy ? <Check size={13} aria-hidden /> : <CloudDownload size={13} aria-hidden />} {label}
    </button>
    {kept && !busy && (
      <button type="button" onClick={() => void forget()} aria-label="Remove the offline copy from this device" style={{ fontSize: 12, background: 'transparent', border: 'none', color: 'var(--fg-muted)', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>Remove</button>
    )}
    </span>
  );
}
