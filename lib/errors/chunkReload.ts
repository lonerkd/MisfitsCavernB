// Deploy skew, healed: when a deployment replaces the build while someone
// is using the suite, the open page still points at the old build's hashed
// chunks. The next lazy load (a navigation, a heavy tab) asks for a chunk
// the new deployment no longer serves, and the visit dies on an error page
// for a build that no longer exists. The remedy is simply a fresh load —
// the new page references the new chunks — so a chunk-load failure reloads
// the page on its own, once, instead of stranding the person on "Something
// broke". The guard below keeps a genuinely broken build from turning that
// into a reload loop: a bounded number of automatic reloads per tab
// session, never two in quick succession; past that, the error page and
// its manual reload button are the honest end of the line.
//
// Detection covers webpack's phrasing (what Next serves) and the standard
// dynamic-import failures the other engines report, since a failed
// `import()` surfaces the same skew outside React's render path.

// The recogniser (isChunkLoadError) lives in ./chunkPattern, a micro-module
// the error boundaries may import synchronously; this module — the guard
// and the reload — is loaded on demand (lib/errors/useChunkReload), so it
// never rides in a page's first-load bundle. It stays free of the reporter
// (./report pulls the Supabase write path); a pin test in
// chunkReload.test.ts holds that line.

import { isChunkLoadError } from './chunkPattern';

export { isChunkLoadError } from './chunkPattern';

export const CHUNK_RELOAD_KEY = 'mc:chunk-reload';
/** Never auto-reload twice inside this window — the first reload either fixed it or the new build is broken too. */
export const CHUNK_RELOAD_WINDOW_MS = 30_000;
/** Hard cap per tab session, so repeated deploys (or a stubborn failure) can never loop forever. */
export const CHUNK_RELOAD_MAX = 3;

export interface ChunkReloadState {
  count: number;
  lastAt: number;
}

export function readChunkReloadState(storage: Pick<Storage, 'getItem'>): ChunkReloadState | null {
  try {
    const raw = storage.getItem(CHUNK_RELOAD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChunkReloadState>;
    if (typeof parsed.count !== 'number' || typeof parsed.lastAt !== 'number') return null;
    return { count: parsed.count, lastAt: parsed.lastAt };
  } catch {
    return null;
  }
}

/** May this chunk failure spend one of the session's automatic reloads? */
export function chunkReloadAllowed(state: ChunkReloadState | null, now: number): boolean {
  if (!state) return true;
  if (state.count >= CHUNK_RELOAD_MAX) return false;
  return now - state.lastAt >= CHUNK_RELOAD_WINDOW_MS;
}

export interface ChunkReloadDeps {
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  reload?: () => void;
  now?: number;
  /** Whether the device has a connection (default: `navigator.onLine`). */
  online?: boolean;
}

/**
 * If `err` is a chunk-load failure and the guard allows it, record the
 * spend and reload the page onto the current build. Returns true when a
 * reload was triggered. Never throws: healing a crash must not crash.
 */
export function maybeReloadForChunkError(err: unknown, deps: ChunkReloadDeps = {}): boolean {
  try {
    if (!isChunkLoadError(err)) return false;
    // Offline, a reload cannot fetch the new build and throws away what was typed since the last save: stay put.
    if ((deps.online ?? (typeof navigator === 'undefined' ? true : navigator.onLine)) === false) return false;
    const storage = deps.storage !== undefined ? deps.storage : typeof window !== 'undefined' ? window.sessionStorage : null;
    if (!storage) return false;
    const now = deps.now ?? Date.now();
    const state = readChunkReloadState(storage);
    if (!chunkReloadAllowed(state, now)) return false;
    // Record before reloading; if the spend can't be recorded, don't
    // reload — an unrecorded reload is how loops start.
    storage.setItem(CHUNK_RELOAD_KEY, JSON.stringify({ count: (state?.count ?? 0) + 1, lastAt: now } satisfies ChunkReloadState));
    (deps.reload ?? (() => window.location.reload()))();
    return true;
  } catch {
    return false;
  }
}
