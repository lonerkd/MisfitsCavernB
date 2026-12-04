import { PixelLoader } from '@/components/brand/PixelLoader';
export default function PortfolioLoading() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)', padding: '80px 24px 40px' }}>
      <div style={{ maxWidth: 'var(--w-content)', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}><PixelLoader variant="twinkle" size={36} /></div>
        <div className="skeleton" style={{ width: 200, height: 30, borderRadius: 8, margin: '0 auto 32px' }} />
        <div style={{ columns: '280px 3', columnGap: 20 }}>
          {[...Array(9)].map((_, i) => (
            <div key={i} className="skeleton" style={{ breakInside: 'avoid', marginBottom: 20, height: 120 + (i % 3) * 60, borderRadius: 14, border: '1px solid rgba(var(--ink-rgb), 0.06)' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
