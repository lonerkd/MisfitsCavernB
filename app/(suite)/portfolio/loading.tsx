import { PixelLoader } from '@/components/brand/PixelLoader';
import { Skeleton } from '@/components/ui/Skeleton';
export default function PortfolioLoading() {
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', padding: '80px 24px 40px' }}>
      <div style={{ maxWidth: 'var(--w-content)', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}><PixelLoader variant="twinkle" size={36} /></div>
        <Skeleton height={30} width={200} radius="sm" style={{ margin: '0 auto 32px' }} />
        <div style={{ columns: '280px 3', columnGap: 20 }}>
          {[...Array(9)].map((_, i) => (
            <Skeleton key={i} height={120 + (i % 3) * 60} radius="md" style={{ breakInside: 'avoid', marginBottom: 20, border: '1px solid var(--hairline)' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
