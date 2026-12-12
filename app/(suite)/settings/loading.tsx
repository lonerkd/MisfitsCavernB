import { PixelLoader } from '@/components/brand/PixelLoader';
import { Skeleton } from '@/components/ui/Skeleton';
export default function SettingsLoading() {
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', padding: '80px 24px 40px' }}>
      <div style={{ maxWidth: 'var(--w-reading)', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}><PixelLoader variant="twinkle" size={36} /></div>
        <Skeleton height={26} width={140} radius="sm" style={{ marginBottom: 28 }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} height={52} radius="sm" style={{ border: '1px solid var(--hairline)' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
