'use client';

import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import { useChunkReload } from '@/lib/errors/useChunkReload';

export default function EditorError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useChunkReload(error);
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 }}>
      <div style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-3)', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--accent)' }}>SCRIPT EDITOR ERROR</div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-muted)', maxWidth: 'var(--w-form)', textAlign: 'center', lineHeight: 1.6 }}>
        {error.message || 'The editor hit an unexpected error. Your script content is safe — it was auto-saved before this crash.'}
      </div>
      {error.digest && (
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)'}}>Error ID: {error.digest}</div>
      )}
      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        <Button onClick={reset} variant="primary" size="sm">TRY AGAIN</Button>
        <Link href="/projects" style={{ padding: '10px 24px', background: 'transparent', color: 'var(--fg)', border: '1px solid rgba(var(--ink-rgb), 0.15)', borderRadius: 8, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: 'pointer', textDecoration: 'none' }}>BACK TO PROJECTS</Link>
      </div>
    </div>
  );
}
