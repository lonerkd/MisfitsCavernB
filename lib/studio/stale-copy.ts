'use client';

// Which lists are showing a saved copy instead of the live rows, so the Studio can say so (a copy that does not say it is a
// copy would be a lie). A tiny external store: `useLiveRows` marks and clears, the banner reads.
import { useSyncExternalStore } from 'react';

const stale = new Map<string, string>();
const listeners = new Set<() => void>();
let snapshot: { count: number; oldest: string | null } = { count: 0, oldest: null };

function publish() {
  const times = [...stale.values()].sort();
  snapshot = { count: stale.size, oldest: times[0] ?? null };
  listeners.forEach((l) => l());
}

export function markStale(key: string, savedAt: string) { if (stale.get(key) !== savedAt) { stale.set(key, savedAt); publish(); } }
export function clearStale(key: string) { if (stale.delete(key)) publish(); }
export function staleSnapshot() { return snapshot; }

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const server = { count: 0, oldest: null } as const;

/** How many lists are a saved copy right now, and when the oldest was saved. */
export function useStaleCopy() {
  return useSyncExternalStore(subscribe, staleSnapshot, () => server);
}
