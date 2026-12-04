'use client';

import Link from 'next/link';
import { useChunkReload } from '@/lib/errors/useChunkReload';

export default function EditorError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useChunkReload(error);
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 }}>
      <div style={{ fontFamily: 'var(--display)', fontSize: '2rem', letterSpacing: '-0.02em', color: 'var(--accent)' }}>SCRIPT EDITOR ERROR</div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-muted)', maxWidth: 'var(--w-form)', textAlign: 'center', lineHeight: 1.6 }}>
        {error.message || 'The editor hit an unexpected error. Your script content is safe — it was auto-saved before this crash.'}
      </div>
      {error.digest && (
        <div style={{ fontFamily: 'var(--mono)', fontSize: 'max(9px, var(--mc-min-font, 0px))', color: 'var(--fg-dim)'}}>Error ID: {error.digest}</div>
      )}
      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        <button onClick={reset} style={{ padding: '10px 24px', background: 'var(--accent)', color: 'var(--on-accent)', border: 'none', borderRadius: 8, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: 'pointer' }}>TRY AGAIN</button>
        <Link href="/projects" style={{ padding: '10px 24px', background: 'transparent', color: 'var(--fg)', border: '1px solid rgba(var(--ink-rgb), 0.15)', borderRadius: 8, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: 'pointer', textDecoration: 'none' }}>BACK TO PROJECTS</Link>
      </div>
    </div>
  );
}