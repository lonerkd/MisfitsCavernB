'use client';

import { useEffect } from 'react';
import { useToast } from '@/components/ui/Toast';
import { matchChord } from '@/lib/os/chords';
import { peekRedo, peekUndo, redoDepth, redoLast, undoDepth, undoLast } from '@/lib/os/undo';
import { listOutbox } from '@/lib/pocket/outbox';

const typing = (t: EventTarget | null): boolean => {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable || !!el.closest?.('[role="textbox"], [role="searchbox"], [role="combobox"]'));
};

/** Ctrl/⌘ Z outside a text box, or Z in the Caps Lock deck (`mc-undo`), takes back the last thing done in this tool (`lib/os/undo.ts`); Shift+Z / Ctrl+Shift+Z redoes what declared a redo. S on the Caps layer (`mc-sync-state`) says where saving stands. In a text box, the box keeps its own history. */
export default function UndoKeys() {
  const { toast } = useToast();
  useEffect(() => {
    const run = async () => {
      const result = await undoLast();
      if (result.status === 'empty') return;
      if (result.status === 'undone') toast(`Undone: ${result.label}`, 'success');
      else toast(`Could not undo “${result.label}”: ${result.message}`, 'error');
    };
    const runRedo = async () => {
      const result = await redoLast();
      if (result.status === 'empty') toast('Nothing to redo here', 'info');
      else if (result.status === 'redone') toast(`Redone: ${result.label}`, 'success');
      else toast(`Could not redo “${result.label}”: ${result.message}`, 'error');
    };
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      const chord = matchChord(e)?.id;
      if (chord === 'undo') {
        if (!peekUndo()) return; // nothing to take back here: leave the key to the browser
        e.preventDefault();
        void run();
      } else if (chord === 'redo' && peekRedo()) {
        e.preventDefault();
        void runRedo();
      }
    };
    const onDeck = () => {
      if (peekUndo()) void run();
      else toast('Nothing to undo here', 'info');
    };
    const onSync = async () => {
      const waiting = await listOutbox().then((rows) => rows.length).catch(() => 0);
      const parts = [
        navigator.onLine ? 'Online — changes save as you make them' : 'Offline — changes wait on this device',
        waiting ? `${waiting} capture${waiting === 1 ? '' : 's'} waiting to send` : 'nothing waiting to send',
        undoDepth() ? `${undoDepth()} undoable here (Z)` : 'nothing to undo here',
        ...(redoDepth() ? [`${redoDepth()} redoable (Shift+Z)`] : []),
      ];
      toast(parts.join(' · '), navigator.onLine && !waiting ? 'success' : 'info');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mc-undo', onDeck);
    window.addEventListener('mc-redo', runRedo);
    window.addEventListener('mc-sync-state', onSync);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mc-undo', onDeck);
      window.removeEventListener('mc-redo', runRedo);
      window.removeEventListener('mc-sync-state', onSync);
    };
  }, [toast]);
  return null;
}
