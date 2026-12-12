import { PixelLoader } from '@/components/brand/PixelLoader';
import { Skeleton } from '@/components/ui/Skeleton';
export default function StudioLoading() {
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', padding: '80px 24px 40px' }}>
      <div style={{ maxWidth: 'var(--w-content)', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}><PixelLoader variant="twinkle" size={36} /></div>
        {/* The header wraps: on a narrow frame the pill drops under the title instead of colliding with it. */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px 16px', marginBottom: 28 }}>
          <div>
            <Skeleton height={10} width={90} radius="xs" style={{ marginBottom: 10 }} />
            <Skeleton height={28} width={220} radius="sm" style={{ maxWidth: '100%' }} />
          </div>
          <Skeleton height={32} width={120} radius="full" />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 36, borderBottom: '1px solid rgba(var(--ink-rgb), 0.07)', paddingBottom: 12 }}>
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} height={14} width={84} radius="xs" />
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20 }}>
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} height={160} radius="md" style={{ border: '1px solid var(--hairline)' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
