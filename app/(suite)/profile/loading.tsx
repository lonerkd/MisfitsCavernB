import { PixelLoader } from '@/components/brand/PixelLoader';
export default function ProfileLoading() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)', padding: '80px 24px 40px' }}>
      <div style={{ maxWidth: 'var(--w-reading)', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}><PixelLoader variant="twinkle" size={36} /></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
          <div className="skeleton" style={{ width: 72, height: 72, borderRadius: '50%' }} />
          <div>
            <div className="skeleton" style={{ width: 160, height: 20, borderRadius: 4, marginBottom: 8 }} />
            <div className="skeleton" style={{ width: 100, height: 12, borderRadius: 4 }} />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {[...Array(3)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 70, borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.06)' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
