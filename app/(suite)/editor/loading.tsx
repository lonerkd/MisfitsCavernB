import { PixelLoader } from '@/components/brand/PixelLoader';

// ScriptOS's frame while it loads: header, scene nav, the page and the side
// panels at their real widths (248 / 272 in app/(suite)/editor/page.tsx), so
// the editor arrives instead of jumping in from near-blank. On a phone the
// panels are overlays and the editor is the centre pane alone, so the loader
// promises that single pane — the branch is the suite's own phone split
// (PHONE_QUERY in lib/os/usePhone.ts, the media query globals.css uses for
// the Lounge), done in CSS because a route loader renders before any client
// hook can measure the screen.
export default function EditorLoading() {
  return (
    <div style={{ height: '100dvh', background: 'var(--bg)', color: 'var(--fg)', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '12px 16px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.07)' }}>
        <div className="skeleton" style={{ width: 150, height: 16, borderRadius: 4 }} />
        <div className="skeleton" style={{ width: 96, height: 24, borderRadius: 9999 }} />
      </div>
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div className="p1-editor-side" style={{ width: 248, flexShrink: 0, borderRight: '1px solid rgba(var(--ink-rgb), 0.05)', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[...Array(7)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 14, width: `${52 + ((i * 17) % 38)}%`, borderRadius: 4 }} />
          ))}
        </div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '28px 20px', overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginBottom: 24 }}>
            <PixelLoader variant="orbit" size={56} label="Loading ScriptOS" />
            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', textTransform: 'var(--caps)' }}>Loading ScriptOS...</div>
          </div>
          <div style={{ width: '100%', maxWidth: 560, background: 'var(--surface)', border: '1px solid rgba(var(--ink-rgb), 0.06)', borderRadius: 14, padding: '26px 28px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="skeleton" style={{ height: 20, width: '46%', borderRadius: 4, margin: '0 auto 6px' }} />
            {[...Array(8)].map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 12, width: `${68 + ((i * 13) % 30)}%`, borderRadius: 4 }} />
            ))}
          </div>
        </div>
        <div className="p1-editor-side" style={{ width: 272, flexShrink: 0, borderLeft: '1px solid rgba(var(--ink-rgb), 0.05)', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="skeleton" style={{ height: 16, width: '55%', borderRadius: 4 }} />
          {[...Array(4)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 44, borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.06)' }} />
          ))}
        </div>
      </div>
      <style>{`
        @media (max-width: 820px), (pointer: coarse) and (max-height: 500px) {
          .p1-editor-side { display: none !important; }
        }
      `}</style>
    </div>
  );
}
