'use client';

import { useEffect } from 'react';
import { useChunkReload } from '@/lib/errors/useChunkReload';
import { reportError } from '@/lib/errors/report';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useChunkReload(error);
  useEffect(() => {
    console.error('Admin error:', error);
    void reportError('render', error, error?.digest);
  }, [error]);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        color: 'var(--fg)',
      }}
    >
      <div style={{ textAlign: 'center', maxWidth: 'var(--w-form)', padding: 40 }}>
        <ShieldAlert size={48} style={{ color: 'var(--accent)', marginBottom: 24 }} />
        <h1
          style={{
            fontFamily: 'var(--display)',
            fontSize: 'var(--display-4)', fontWeight: 800,
            letterSpacing: '-0.02em',
            marginBottom: 12,
          }}
        >
          ADMIN ERROR
        </h1>
        <p
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 11,
            lineHeight: 1.8,
            marginBottom: 32, color: 'var(--fg-dim)' }}
        >
          {error.message || 'An unexpected error occurred in the admin panel.'}
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={reset}
            style={{
              padding: '10px 24px',
              background: 'var(--accent)',
              color: 'var(--on-accent)',
              border: 'none',
              borderRadius: 8,
              fontFamily: 'var(--mono)',
              fontSize: 11,
              letterSpacing: 'var(--caps-track)',
              cursor: 'pointer',
              textTransform: 'var(--caps)',
            }}
          >
            Try Again
          </button>
          <Link
            href="/"
            style={{
              padding: '10px 24px',
              background: 'transparent',
              color: 'var(--fg-muted)',
              border: '1px solid rgba(var(--ink-rgb), 0.15)',
              borderRadius: 8,
              fontFamily: 'var(--mono)',
              fontSize: 11,
              letterSpacing: 'var(--caps-track)',
              cursor: 'pointer',
              textTransform: 'var(--caps)',
              textDecoration: 'none',
            }}
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
