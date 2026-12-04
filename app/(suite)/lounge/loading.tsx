import { PixelLoader } from '@/components/brand/PixelLoader';

// The Lounge's frame while it loads, in the page's own shapes: on a desk the
// top bar, the channel rail beside the conversation, and the composer inside
// it; on a phone the single list pane the page opens on (useLounge's default
// pane), full width. The branch is the page's own phone split (PHONE_QUERY in
// lib/os/usePhone.ts, the media query globals.css uses for .mc-lounge), done
// in CSS because a route loader renders before any client hook can measure
// the screen — the old loader promised every device the desktop frame, so on
// a phone a page that never arrives snapped into the real one.
export default function LoungeLoading() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)', color: 'var(--fg)', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '32px 24px 20px' }}>
        <PixelLoader variant="twinkle" size={44} label="Entering the Lounge" />
        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)' }}>
          ENTERING LOUNGE...
        </span>
      </div>

      {/* Desk: top bar, rail, conversation with its composer. */}
      <div className="p1-lounge-split" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, width: '100%', padding: '0 24px 24px', boxSizing: 'border-box' }}>
        <div className="skeleton" style={{ height: 44, borderRadius: 8, marginBottom: 16 }} />
        <div style={{ flex: 1, display: 'flex', gap: 16, minHeight: 0 }}>
          <div style={{ width: 200, flexShrink: 0, borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.04)', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[...Array(6)].map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 18, width: `${58 + ((i * 23) % 34)}%`, borderRadius: 4 }} />
            ))}
          </div>
          <div style={{ flex: 1, borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.04)', display: 'flex', flexDirection: 'column', gap: 8, padding: 16 }}>
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="skeleton"
                style={{
                  height: 40,
                  width: `${40 + ((i * 37) % 50)}%`, // varied but the same on server and browser
                  borderRadius: 8,
                }}
              />
            ))}
            <div className="skeleton" style={{ height: 48, borderRadius: 8, marginTop: 'auto' }} />
          </div>
        </div>
      </div>

      {/* Phone: the list pane alone, full width — the pane the page opens on. */}
      <div className="p1-lounge-phone" style={{ flex: 1, display: 'none', flexDirection: 'column', gap: 12, width: '100%', padding: '0 16px 24px', boxSizing: 'border-box' }}>
        {[...Array(7)].map((_, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 14, flexShrink: 0 }} />
            <div className="skeleton" style={{ height: 16, width: `${44 + ((i * 29) % 40)}%`, borderRadius: 4 }} />
          </div>
        ))}
      </div>

      <style>{`
        @media (max-width: 820px), (pointer: coarse) and (max-height: 500px) {
          .p1-lounge-split { display: none !important; }
          .p1-lounge-phone { display: flex !important; }
        }
      `}</style>
    </div>
  );
}
