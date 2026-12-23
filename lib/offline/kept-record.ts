// The record of a project kept on this device (`keep.ts`), alone, so the project page can show it without loading the
// code that does the keeping (that loads when the button is pressed).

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
/** Fired on this window when a record changes (the storage event only reaches other windows). */
export const KEPT_EVENT = 'mc-offline-kept';
