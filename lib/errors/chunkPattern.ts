// The recogniser half of the chunk healer (lib/errors/chunkReload.ts): is
// this failure a stale-build chunk that a fresh load would fix? It lives in
// its own micro-module because the root error boundary needs it
// synchronously, during render, to choose its copy — while the reload
// machinery behind it (session guard, storage) is loaded on demand by
// useChunkReload, so none of it rides in a page's first-load bundle.
// Dependency-free on purpose: the reporter (./report) pulls the Supabase
// write path, and importing it here once tipped /studio over its bundle
// budget.

/**
 * The message an unknown thrown value carries — the message half of
 * report.ts's describeError, kept local for the reason above.
 */
function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name || 'Error';
  if (typeof err === 'string') return err;
  try { return JSON.stringify(err) ?? String(err); } catch { return String(err); }
}

const CHUNK_PATTERNS = [
  /Loading chunk \d+ failed/i,
  /Loading CSS chunk \d+ failed/i,
  /Failed to fetch dynamically matched (import|module)/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
];

/** Is this failure a stale-build chunk that a fresh load would fix? */
export function isChunkLoadError(err: unknown): boolean {
  if (err != null && typeof err === 'object' && (err as { name?: unknown }).name === 'ChunkLoadError') return true;
  const message = errorMessage(err);
  return CHUNK_PATTERNS.some((re) => re.test(message));
}
