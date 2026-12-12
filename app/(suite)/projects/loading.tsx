import { PixelLoader } from '@/components/brand/PixelLoader';
import { Skeleton } from '@/components/ui/Skeleton';

// The board's frame while it loads: the mark, then the phase columns in the
// board's own shape (260px columns, a header line and 96px cards — the same
// skeleton the board page itself shows while its data loads), so the suite's
// most structural page arrives instead of jumping in from near-blank.
export default function ProjectsLoading() {
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', padding: '56px 24px 40px', overflow: 'hidden', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, marginBottom: 40 }}>
        <PixelLoader variant="orbit" size={72} label="Loading Projects" />
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', textTransform: 'var(--caps)' }}>Loading Projects...</div>
      </div>
      <div aria-hidden style={{ display: 'flex', gap: 18, padding: '4px 2px' }}>
        {[0, 1, 2, 3].map((c) => (
          <div key={c} style={{ width: 260, flexShrink: 0 }}>
            <Skeleton height={14} width="50%" radius="xs" style={{ marginBottom: 16 }} />
            {[0, 1].map((r) => (
              <Skeleton key={r} height={96} radius="md" style={{ marginBottom: 12 }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
