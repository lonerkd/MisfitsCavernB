// Bandwidth-aware background work (BACKLOG 4.13). A person on Data Saver, or on a connection the browser calls 2g, did not ask the
// app to fetch a whole kept project again behind their back. Work they asked for (a save, Keep offline, opening a page) is never
// held by this; only the quiet refresh of kept copies is.

/** The slice of `navigator.connection` this reads (Chromium only; elsewhere it is absent and nothing is held). */
export interface ConnectionHint { saveData?: boolean; effectiveType?: string }

/** True when quiet, large background fetches should wait for a better moment. */
export function holdBackgroundWork(conn: ConnectionHint | null | undefined): boolean {
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g';
}

export function currentConnection(): ConnectionHint | null {
  if (typeof navigator === 'undefined') return null;
  return (navigator as Navigator & { connection?: ConnectionHint }).connection ?? null;
}
