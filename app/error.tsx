'use client';

import Link from 'next/link';

import { useEffect, useState } from 'react';
import { useChunkReload } from '@/lib/errors/useChunkReload';
import { reportError } from '@/lib/errors/report';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // A stale-build chunk failure heals itself with one automatic reload
  // onto the current build (lib/errors/chunkReload); anything else is
  // reported and shown as before. The recogniser is imported on demand
  // too (this boundary rides in every page's bundle, and /studio's budget
  // has no room for it statically): until it answers, the page shows the
  // generic copy and no error details, so a chunk failure never flashes
  // its raw message before the reload lands.
  useChunkReload(error);
  const [chunk, setChunk] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void import('@/lib/errors/chunkPattern')
      .then((m) => { if (live) setChunk(m.isChunkLoadError(error)); })
      .catch(() => { if (live) setChunk(false); });
    return () => { live = false; };
  }, [error]);
  useEffect(() => {
    console.error('Unhandled page error:', error);
    void reportError('render', error, error?.digest);
  }, [error]);

  return (
    <main id="main-content" tabIndex={-1} style={{
      minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg)', color: 'var(--fg)', padding: 24, textAlign: 'center', gap: 18,
    }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--accent)', textTransform: 'var(--caps)' }}>
        Something broke
      </span>
      <h1 style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800, letterSpacing: 'var(--caps-track)', margin: 0, maxWidth: 'var(--w-form)' }}>
        This page hit an unexpected error.
      </h1>
      <p style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-muted)', maxWidth: 440 }}>
        {chunk
          ? 'The Cavern was just updated to a new version. Reloading you onto it now — your work is saved as you go.'
          : 'Nothing else on the site is affected. Try again, or head back home.'}
      </p>
      {chunk === false && (
      <div style={{ background: 'rgba(var(--danger-rgb), 0.1)', border: '1px solid rgba(var(--danger-rgb), 0.2)', padding: '12px', borderRadius: '8px', color: 'var(--danger)', fontFamily: 'var(--mono)', fontSize: 11, maxWidth: 600, wordBreak: 'break-all', textAlign: 'left' }}>
        <strong>Error Details:</strong> {error?.message || 'Unknown Error'} <br/>
        {error?.digest && <span style={{opacity: 0.7}}>Digest: {error.digest}</span>}
      </div>
      )}
      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        <button
          onClick={() => window.location.reload()}
          style={{
            padding: '10px 22px', borderRadius: 9999, background: 'var(--accent)', color: 'var(--on-accent)',
            border: 'none', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
            textTransform: 'var(--caps)', fontWeight: 600, cursor: 'pointer',
          }}
        >
          Try Again
        </button>
        <Link
          href="/"
          style={{
            padding: '10px 22px', borderRadius: 9999, background: 'transparent', color: 'var(--fg)',
            border: '1px solid rgba(var(--fg-rgb), 0.15)', fontFamily: 'var(--mono)', fontSize: 11,
            letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', fontWeight: 600, cursor: 'pointer', textDecoration: 'none',
          }}
        >
          Go Home
        </Link>
      </div>
    </main>
  );
}
