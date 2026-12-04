'use client';

// The error boundaries' half of the chunk healer: when a boundary catches
// an error, give the healer (lib/errors/chunkReload.ts) its chance to
// reload onto the current build. The healer is imported dynamically, on
// demand, so its guard and storage logic never ride in a page's first-load
// bundle — carrying it statically once tipped /studio over its bundle
// budget. The recogniser the boundaries also need during render is the
// micro-module lib/errors/chunkPattern.ts.

import { useEffect } from 'react';

/** Error boundaries call this with the error they caught. */
export function useChunkReload(error: unknown): void {
  useEffect(() => {
    if (error == null) return;
    void import('./chunkReload').then((m) => { m.maybeReloadForChunkError(error); }).catch(() => { /* healing must not crash */ });
  }, [error]);
}
