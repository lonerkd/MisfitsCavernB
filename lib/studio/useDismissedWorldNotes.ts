'use client';

// Which World notes ("It is on purpose") a person has dismissed on a project. Theirs, on every device: one row per note
// in brain_decisions, under a `world:` id the project brain raises no need for. Dismissals this device kept before
// that are moved to the account once.

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useBrainMemory } from '@/lib/brain/memory';
import { readDismissed, writeDismissed } from '@/lib/scriptos/warning-dismissals';

const PREFIX = 'world:';
const MAX = 160; // brain_decisions.need_id

/** The note's id as a need id; one too long for the column keeps its start and ends in a hash of the whole. */
export function worldNeedId(noteId: string): string {
  const id = PREFIX + noteId;
  if (id.length <= MAX) return id;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return `${id.slice(0, MAX - 9)}~${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function useDismissedWorldNotes(projectId: string, userId: string | null | undefined, onError: () => void) {
  const { dismissed, loaded, dismiss, clear } = useBrainMemory(projectId, userId);
  const deviceKey = `${PREFIX}${projectId}`;
  const moved = useRef('');

  useEffect(() => {
    if (!loaded || !userId || moved.current === deviceKey) return;
    moved.current = deviceKey;
    const old = [...readDismissed(deviceKey)];
    if (!old.length) return;
    // One at a time: each save builds on the log the one before it left. A failure keeps the device's copy for next time.
    void (async () => {
      for (const id of old) await dismiss(worldNeedId(id));
      writeDismissed(deviceKey, new Set());
    })().catch(onError);
  }, [loaded, userId, deviceKey, dismiss, onError]);

  const ids = useMemo(() => ({ has: (noteId: string) => dismissed.has(worldNeedId(noteId)) }), [dismissed]);
  return {
    ids,
    loaded,
    dismiss: useCallback((noteId: string) => { void dismiss(worldNeedId(noteId)).catch(onError); }, [dismiss, onError]),
    restore: useCallback((noteId: string) => { void clear(worldNeedId(noteId)).catch(onError); }, [clear, onError]),
  };
}
