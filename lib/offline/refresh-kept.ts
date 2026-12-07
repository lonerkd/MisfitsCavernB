// A project kept on this device (`keep.ts`) holds pages and build files from the deploy it was kept under. After a newer deploy
// those files go stale, and the kept pages would start old code offline. This finds the kept projects that are old enough to
// be worth fetching again, so the app can refresh them quietly on a visit that has a connection.
import { keptKey, type KeptRecord } from './kept-record';

export const KEPT_MAX_AGE_MS = 24 * 3_600_000;

/** Project ids this account has kept whose copy is older than `maxAgeMs`, oldest first. Reads localStorage only. */
export function staleKeptProjects(store: Pick<Storage, 'length' | 'key' | 'getItem'>, userId: string, now: Date, maxAgeMs = KEPT_MAX_AGE_MS): string[] {
  const prefix = keptKey('', userId);
  const out: Array<{ id: string; at: number }> = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k || !k.startsWith(prefix)) continue;
    try {
      const rec = JSON.parse(store.getItem(k) ?? 'null') as KeptRecord | null;
      const at = rec ? Date.parse(rec.savedAt) : NaN;
      if (Number.isFinite(at) && now.getTime() - at >= maxAgeMs) out.push({ id: k.slice(prefix.length), at });
    } catch { /* not a record */ }
  }
  return out.sort((a, b) => a.at - b.at).map((o) => o.id);
}

/** Fetch the stale ones again, one after another (each is many requests). A failure leaves the old copy and moves on. */
export async function refreshKept(ids: string[], keep: (projectId: string) => Promise<unknown>): Promise<number> {
  let done = 0;
  for (const id of ids) {
    try { await keep(id); done += 1; } catch { /* the old copy stays */ }
  }
  return done;
}
