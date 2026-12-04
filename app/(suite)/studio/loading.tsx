import { PixelLoader } from '@/components/brand/PixelLoader';
export default function StudioLoading() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)', padding: '80px 24px 40px' }}>
      <div style={{ maxWidth: 'var(--w-content)', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}><PixelLoader variant="twinkle" size={36} /></div>
        {/* The header wraps: on a narrow frame the pill drops under the title instead of colliding with it. */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px 16px', marginBottom: 28 }}>
          <div>
            <div className="skeleton" style={{ width: 90, height: 10, borderRadius: 4, marginBottom: 10 }} />
            <div className="skeleton" style={{ width: 220, height: 28, borderRadius: 8, maxWidth: '100%' }} />
          </div>
          <div className="skeleton" style={{ width: 120, height: 32, borderRadius: 9999 }} />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 36, borderBottom: '1px solid rgba(var(--ink-rgb), 0.07)', paddingBottom: 12 }}>
          {[...Array(6)].map((_, i) => (
            <div key={i} className="skeleton" style={{ width: 84, height: 14, borderRadius: 4 }} />
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20 }}>
          {[...Array(6)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 160, borderRadius: 14, border: '1px solid rgba(var(--ink-rgb), 0.06)' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
