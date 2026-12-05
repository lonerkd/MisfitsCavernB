/**
 * Keep a project on this device (wishlist 4.13): everything it needs to open and work with no signal, fetched now while
 * there is one. Three parts, each already able to work offline once it holds a copy:
 *
 * - its scripts, copied into the editor's own store (`keepProjectScripts`), so the editor opens and writes them offline
 *   and the offline queue sends the edits later;
 * - the shoot day, as On set's own last-seen copy (`saveSnapshot`), so On set opens on the day without signal;
 * - the pages themselves (each script in the editor, On set, the Studio, the project page) and the build files they
 *   name, through the service worker (`public/sw.js`, message `mc-keep-pages`).
 *
 * What was kept and when is a device-level fact, so it lives in localStorage (one key per project).
 */
import { keepProjectScripts } from '@/lib/scriptos/storage';
import { saveSnapshot } from '@/lib/studio/onset-offline';
import { ON_SET_HREF } from '@/lib/island/onset';

export interface KeptRecord {
  savedAt: string;
  scripts: number;
  /** Pages the service worker stored, and how many it could not. */
  pages: number;
  pagesFailed: number;
  /** Build files (the code the pages run) that could not be stored: those pages may not start offline. */
  filesFailed: number;
  /** Whether the shoot day (On set) was kept: false for a project with no call sheets yet. */
  day: boolean;
}

/** Per person and project: on a shared device one account's copy is not another's. */
export const keptKey = (projectId: string, userId: string) => `mc_offline_kept_${userId}_${projectId}`;
const KEY = keptKey;
/** Fired on this window when a record changes (the storage event only reaches other windows). */
export const KEPT_EVENT = 'mc-offline-kept';

export function readKept(projectId: string, userId: string): KeptRecord | null {
  try { const raw = localStorage.getItem(KEY(projectId, userId)); return raw ? JSON.parse(raw) as KeptRecord : null; } catch { return null; }
}

export function forgetKept(projectId: string, userId: string): void {
  try { localStorage.removeItem(KEY(projectId, userId)); } catch { /* private window: nothing was stored */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(KEPT_EVENT));
}

/** The pages a kept project opens offline. Same-origin paths only; the worker refuses anything else. */
export function pagesToKeep(projectId: string, scriptIds: string[]): string[] {
  return [
    `/projects/${projectId}`,
    '/studio',
    ON_SET_HREF,
    '/editor',
    ...scriptIds.map((id) => `/editor?script=${encodeURIComponent(id)}`),
  ];
}

/** Ask the service worker to store pages. Resolves with what it stored; rejects when there is no worker to ask. */
export function askWorkerToKeep(paths: string[], timeoutMs = 180_000): Promise<{ kept: number; failed: number; filesFailed?: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) { reject(new Error('This browser cannot keep pages offline')); return; }
    navigator.serviceWorker.ready.then((reg) => {
      const worker = reg.active;
      if (!worker) { reject(new Error('The offline helper is not running yet; reload and try again')); return; }
      const channel = new MessageChannel();
      const timer = setTimeout(() => reject(new Error('Keeping the pages took too long')), timeoutMs);
      channel.port1.onmessage = (e) => { clearTimeout(timer); resolve(e.data as { kept: number; failed: number; filesFailed?: number }); };
      worker.postMessage({ type: 'mc-keep-pages', paths }, [channel.port2]);
    }, reject);
  });
}

export interface KeepDeps {
  keepScripts: (projectId: string) => Promise<string[]>;
  readDay: (projectId: string) => Promise<{ sheets: unknown[]; calls: unknown[]; log: unknown[]; scenes: unknown[]; shots: unknown[] }>;
  keepPages: (paths: string[]) => Promise<{ kept: number; failed: number; filesFailed?: number }>;
  now: () => Date;
  userId: string;
}

/**
 * Keep the project. The scripts must succeed (they are the work); the day and the pages are kept as far as they go and
 * the record says what was. Throws only when the scripts could not be read.
 */
export async function keepProject(projectId: string, deps: KeepDeps): Promise<KeptRecord> {
  const ids = await deps.keepScripts(projectId);
  let day = false;
  try {
    const d = await deps.readDay(projectId);
    if (d.sheets.length) {
      saveSnapshot(projectId, { savedAt: deps.now().toISOString(), ...d });
      day = true;
    }
  } catch { /* the day stays as On set last saw it */ }
  const paths = pagesToKeep(projectId, ids);
  let pages: { kept: number; failed: number; filesFailed?: number } = { kept: 0, failed: paths.length };
  try { pages = await deps.keepPages(paths); } catch { /* scripts and the day still open in pages already visited */ }
  const record: KeptRecord = {
    savedAt: deps.now().toISOString(), scripts: ids.length, pages: pages.kept, pagesFailed: pages.failed, filesFailed: pages.filesFailed ?? 0, day,
  };
  try { localStorage.setItem(KEY(projectId, deps.userId), JSON.stringify(record)); } catch { /* full: the copies are still there */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(KEPT_EVENT));
  return record;
}

/** The real dependencies: the editor's store, On set's own reads, the service worker. */
export async function keepProjectNow(projectId: string, userId: string): Promise<KeptRecord> {
  const { studio } = await import('@/lib/studio');
  return keepProject(projectId, {
    userId,
    keepScripts: keepProjectScripts,
    readDay: async (id) => {
      const [sheets, calls, log, scenes, shots] = await Promise.all([
        studio.listCallSheets(id), studio.listCalls(id), studio.listSetLog(id), studio.listProjectScenes(id), studio.listShots(id),
      ]);
      return { sheets, calls, log, scenes, shots };
    },
    keepPages: (paths) => askWorkerToKeep(paths),
    now: () => new Date(),
  });
}
