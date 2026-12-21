'use client';

import { EASE_EXPO } from '@/lib/ui/motion';

import { Send, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Lounge } from '@/components/lounge/useLounge';
import { useOverlayLayer } from '@/lib/os/overlayStack';

export function ThreadPanel({ l }: { l: Lounge }) {
  const { threadParent, setThreadParent, threadInput, setThreadInput, currentUser, threadReplies, handleThreadSend } = l;
  const reduce = useReducedMotion();
  // On the overlay stack while open: the bars' back chevron closes the thread before it navigates anywhere.
  useOverlayLayer(!!threadParent, () => setThreadParent(null));
  if (!threadParent) return null;
  return (
    <>
      <div aria-hidden className="mc-lounge-backdrop" onClick={() => setThreadParent(null)} />
      <motion.div
      className="mc-lounge-thread-panel"
      initial={{ x: reduce ? 0 : 380 }} animate={{ x: 0 }} exit={{ x: reduce ? 0 : 380 }} transition={{ duration: reduce ? 0 : 0.25, ease: EASE_EXPO }}
      style={{ position: 'fixed', top: 0, right: 0, bottom: 0, paddingTop: 'var(--mc-safe-top)', paddingRight: 'var(--mc-safe-right)', width: 'min(94vw, 380px)', background: 'var(--surface)', borderLeft: '1px solid rgba(var(--ink-rgb), 0.08)', backdropFilter: 'var(--blur-lg)', zIndex: 200, display: 'flex', flexDirection: 'column', boxShadow: '-20px 0 60px rgba(var(--scrim-rgb), 0.6)' }}
    >
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--hairline)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--ok)' }}>Thread</span>
        <button onClick={() => setThreadParent(null)} aria-label="Close thread" style={{ background: 'transparent', border: 'none', color: 'var(--fg-muted)', cursor: 'pointer', width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: -12 }}><X size={16} /></button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
        <div style={{ paddingBottom: 12, marginBottom: 12, borderBottom: '1px solid var(--hairline)' }}>
          <div style={{ fontFamily: 'var(--display)', fontSize: 12, letterSpacing: '-0.02em', color: 'var(--accent)', marginBottom: 4 }}>{threadParent.user}</div>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 14, lineHeight: 1.6, color: 'rgba(var(--fg-rgb), 0.85)' }}>{threadParent.text}</div>
        </div>
        {threadReplies.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--fg-dim)', marginTop: 40, fontFamily: 'var(--mono)', fontSize: 11 }}>No replies yet — start the thread.</div>
        ) : threadReplies.map(r => (
          <div key={r.id} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 2 }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: r.sender_id === currentUser?.id ? 'var(--accent)' : 'var(--ok)', fontWeight: 600 }}>{r.sender_id === currentUser?.id ? 'You' : r.user}</span>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-subtle)' }}>{r.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 14, lineHeight: 1.6, color: 'rgba(var(--fg-rgb), 0.82)' }}>{r.text}</div>
          </div>
        ))}
      </div>
      <div className="mc-lounge-thread-reply" style={{ padding: 12, borderTop: '1px solid var(--hairline)', display: 'flex', gap: 8 }}>
        <input value={threadInput} onChange={e => setThreadInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleThreadSend(); } }}
          placeholder="Reply…" style={{ flex: 1, padding: '10px 12px', background: 'rgba(var(--ink-rgb), 0.03)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8, color: 'var(--fg)', fontFamily: 'var(--serif)', fontSize: 13, outline: 'none' }} />
        <button onClick={handleThreadSend} aria-label="Send message" style={{ padding: '10px 12px', background: threadInput.trim() ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.05)', border: 'none', color: threadInput.trim() ? 'var(--bg)' : 'var(--fg-muted)', borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center' }}><Send size={14} /></button>
      </div>
    </motion.div>
    </>
  );
}
