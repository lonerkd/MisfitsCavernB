'use client';
// A note not yet saved outlives its panel: a phone's sheet unmounts the panel on every tab switch, and the words typed
// went with it. Held in memory only (gone on reload), per person and per script or project.
import { useCallback, useSyncExternalStore } from 'react';

export type NoteDraftOwner = { userId: string | null | undefined; projectId?: string | null; scriptId?: string | null };

const drafts = new Map<string, string>();
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

/** The draft, and how to change it; an empty string forgets it. */
export function useNoteDraft({ userId, projectId, scriptId }: NoteDraftOwner): [string, (next: string) => void] {
  const key = `${userId ?? ''}|${projectId ?? ''}|${scriptId ?? ''}`;
  const draft = useSyncExternalStore(subscribe, () => drafts.get(key) ?? '', () => '');
  const setDraft = useCallback((next: string) => {
    if (next) drafts.set(key, next);
    else drafts.delete(key);
    listeners.forEach((fn) => fn());
  }, [key]);
  return [draft, setDraft];
}
