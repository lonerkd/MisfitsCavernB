import { PixelLoader } from '@/components/brand/PixelLoader';
import { Skeleton } from '@/components/ui/Skeleton';
export default function ProfileLoading() {
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', padding: '80px 24px 40px' }}>
      <div style={{ maxWidth: 'var(--w-reading)', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}><PixelLoader variant="twinkle" size={36} /></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
          <Skeleton height={72} width={72} radius="full" />
          <div>
            <Skeleton height={20} width={160} radius="xs" style={{ marginBottom: 8 }} />
            <Skeleton height={12} width={100} radius="xs" />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} height={70} radius="sm" style={{ border: '1px solid var(--hairline)' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
