'use client';

// The admin error boundary: it renders inside the admin shell (the layout
// stays), so it is a plain message with the way back, not a second screen.

import { useEffect } from 'react';
import { useChunkReload } from '@/lib/errors/useChunkReload';
import { reportError } from '@/lib/errors/report';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';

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
    <div style={{ maxWidth: 'var(--w-form)', padding: '24px 0' }}>
      <ShieldAlert size={32} style={{ color: 'var(--accent)', marginBottom: 16 }} aria-hidden />
      <h2 style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800, margin: '0 0 12px' }}>
        Admin error
      </h2>
      <p style={{ fontSize: 13, lineHeight: 1.6, margin: '0 0 24px', color: 'var(--fg-muted)' }}>
        {error.message || 'An unexpected error occurred in the admin panel.'}
      </p>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Button type="button" onClick={reset}>Try again</Button>
        <Button href="/" variant="quiet">Return home</Button>
      </div>
    </div>
  );
}
