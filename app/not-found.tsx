import Link from 'next/link';

export default function NotFound() {
  return (
    <main id="main-content" tabIndex={-1} style={{
      minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg)', color: 'var(--fg)', padding: 24, textAlign: 'center', gap: 18,
    }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--accent)', textTransform: 'var(--caps)' }}>
        404
      </span>
      <h1 style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800, letterSpacing: 'var(--caps-track)', margin: 0, maxWidth: 'var(--w-form)' }}>
        This page doesn&apos;t exist.
      </h1>
      <p style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-muted)', maxWidth: 440 }}>
        Check the link, or head back home.
      </p>
      <Link
        href="/"
        style={{
          padding: '10px 22px', borderRadius: 9999, background: 'var(--accent)', color: 'var(--on-accent)',
          border: 'none', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
          textTransform: 'var(--caps)', fontWeight: 600, textDecoration: 'none', marginTop: 8,
        }}
      >
        Go Home
      </Link>
    </main>
  );
}
