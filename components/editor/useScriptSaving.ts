import { useCallback, useEffect, useRef, useState } from 'react';
import { saveScript, type StoredScript } from '@/lib/scriptos/storage';

type ToastFn = (message: string, type?: 'success' | 'error' | 'info') => void;

/** How a flush landed: on the server, only on this device (it will sync), or not at all. */
export type FlushResult = 'saved' | 'device' | 'failed';

// Saving for the editor page (restructure phase 7 — moved out of the page
// unchanged): the debounced autosave, the "only on this device" state with
// its one-time warning, and Save now. The page reads `saving` and
// `syncPending` for its status line and the Pill, and calls `handleSave`
// from the save chord and the menus.
//
// flushSave (Dec 12 2026, data loss): switching scripts within the 2 s
// debounce used to drop the last keystrokes — the cleanup cleared the timer
// and the new script replaced the buffer. Every switch now awaits
// flushSave() first (useScriptOpening): it cancels the pending timer and
// saves the latest text immediately. 'device' still switches (getScript
// prefers the on-device copy, so nothing is lost); 'failed' (nothing was
// stored anywhere, e.g. signed out) blocks the switch.
export function useScriptSaving({ currentScript, content, setCurrentScript, toast, toastRef }: {
  currentScript: StoredScript | null;
  content: string;
  setCurrentScript: (s: StoredScript) => void;
  toast: ToastFn;
  toastRef: { current: ToastFn };
}) {
  const [saving, setSaving] = useState(false);
  // True while the latest save is only on this device (server unreachable);
  // storage retries it automatically. Drives the status bar + a one-time toast.
  const [syncPending, setSyncPending] = useState(false);
  const warnedUnsyncedRef = useRef(false);
  // The newest text and script, readable from the stable flushSave below.
  const latestRef = useRef<{ script: StoredScript | null; content: string }>({ script: currentScript, content });
  latestRef.current = { script: currentScript, content };
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // What the last completed save stored, so a flush with nothing new is free.
  const lastSavedRef = useRef<{ id: string; title: string; content: string } | null>(null);
  const inFlightRef = useRef<Promise<{ result: FlushResult; saved: StoredScript | null }> | null>(null);

  const performSave = useCallback(async (): Promise<{ result: FlushResult; saved: StoredScript | null }> => {
    // Loop: text typed while a save is in flight is saved by the next pass,
    // so when this resolves the buffer on screen is the buffer stored.
    let result: FlushResult = 'saved';
    let saved: StoredScript | null = null;
    for (;;) {
      const { script, content: text } = latestRef.current;
      if (!script) return { result: 'saved', saved };
      // A script just opened is what the server already holds: opening it is not an edit, so it is not written
      // back (the editor used to save the unchanged script two seconds after every open; owner's walk, Dec 12).
      if (lastSavedRef.current?.id !== script.id) lastSavedRef.current = { id: script.id, title: script.title, content: script.content ?? '' };
      const last = lastSavedRef.current;
      if (last && last.id === script.id && last.title === script.title && last.content === text) return { result, saved };
      setSaving(true);
      saved = await saveScript({ id: script.id, title: script.title, content: text });
      setSaving(false);
      if (!saved) { setSyncPending(true); return { result: 'failed', saved: null }; }
      lastSavedRef.current = { id: script.id, title: script.title, content: text };
      result = saved.syncPending ? 'device' : 'saved';
      setSyncPending(!!saved.syncPending);
      if (latestRef.current.script?.id !== script.id) return { result, saved };
    }
  }, []);

  /** Save now, joining a save already in flight instead of racing it. */
  const saveNow = useCallback(() => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (!inFlightRef.current) {
      inFlightRef.current = performSave().finally(() => { inFlightRef.current = null; });
    }
    return inFlightRef.current;
  }, [performSave]);

  const flushSave = useCallback(async (): Promise<FlushResult> => (await saveNow()).result, [saveNow]);

  useEffect(() => {
    if (!currentScript) return;
    const timer = setTimeout(() => {
      timerRef.current = null;
      void flushSave().then((result) => {
        if (result !== 'saved' && !warnedUnsyncedRef.current) {
          warnedUnsyncedRef.current = true;
          toastRef.current("Can't reach the server — saved on this device; will sync automatically.", 'error');
        } else if (result === 'saved') {
          warnedUnsyncedRef.current = false;
        }
      });
    }, 2000);
    timerRef.current = timer;
    return () => { clearTimeout(timer); if (timerRef.current === timer) timerRef.current = null; };
  }, [content, currentScript, toastRef, flushSave]);

  // Leaving the editor (unmount) with the debounce still pending: start the
  // save rather than clearing the timer and dropping the last keystrokes.
  useEffect(() => () => { void flushSave(); }, [flushSave]);

  const handleSave = useCallback(async () => {
    const { script } = latestRef.current;
    if (!script) return;
    const { result, saved } = await saveNow();
    if (result === 'failed') {
      toast('Could not save — you appear to be signed out.', 'error');
      return;
    }
    // Keep the page's copy of the script the one that was just stored (saved
    // is null when there was nothing new to store — already saved).
    if (saved && latestRef.current.script?.id === script.id) setCurrentScript(saved);
    if (result === 'device') toast('Saved on this device — it will sync when the server is reachable.', 'error');
    else toast('Screenplay saved to cloud.', 'success');
  }, [saveNow, setCurrentScript, toast]);

  return { saving, syncPending, handleSave, flushSave };
}
