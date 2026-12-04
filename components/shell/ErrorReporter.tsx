'use client';

// Sends every uncaught error and unhandled rejection in the browser to the
// suite's error log (Admin › Errors). Renders nothing. A stale-build chunk
// failure is the one exception: it is healed on the spot with one guarded
// automatic reload (lib/errors/chunkReload), never logged.

import { useEffect } from 'react';
import { reportError } from '@/lib/errors/report';

export default function ErrorReporter() {
  useEffect(() => {
    // The healer is imported on demand, when an error actually arrives, so
    // it never rides in the shell's first-load bundle.
    const healOrReport = (kind: 'window' | 'promise', err: unknown) => {
      void import('@/lib/errors/chunkReload')
        .then((m) => { if (!m.maybeReloadForChunkError(err)) void reportError(kind, err); })
        .catch(() => { void reportError(kind, err); });
    };
    const onError = (e: ErrorEvent) => { healOrReport('window', e.error ?? e.message); };
    const onRejection = (e: PromiseRejectionEvent) => { healOrReport('promise', e.reason); };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => { window.removeEventListener('error', onError); window.removeEventListener('unhandledrejection', onRejection); };
  }, []);
  return null;
}
