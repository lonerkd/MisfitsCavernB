'use client';

import { createContext, useContext, useState, useCallback, useEffect, useId, useRef, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  id: string;
  resolve: (ok: boolean) => void;
}

interface ConfirmContextValue {
  confirm: (opts: ConfirmOptions | string) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextValue>({ confirm: async () => false });

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const uid = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = `${uid}-title`;
  const messageId = `${uid}-message`;

  const confirm = useCallback((opts: ConfirmOptions | string) => {
    const normalized: ConfirmOptions = typeof opts === 'string' ? { message: opts } : opts;
    // Taken before the box mounts: its own Confirm button takes focus on mount.
    openerRef.current = document.activeElement as HTMLElement | null;
    return new Promise<boolean>(resolve => {
      setPending({ id: Date.now().toString(), resolve, danger: true, ...normalized });
    });
  }, []);

  const close = (ok: boolean) => {
    setPending(prev => { prev?.resolve(ok); return null; });
  };

  // While the question is up: Tab stays inside the box, Escape answers no, and focus goes back to what opened it.
  const asking = pending?.id;
  useEffect(() => {
    if (!asking) return;
    const opener = openerRef.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); return; }
      if (e.key !== 'Tab') return;
      const list = Array.from(boxRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || !boxRef.current?.contains(at))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || !boxRef.current?.contains(at))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('keydown', onKey, true); opener?.focus?.(); };
  }, [asking]);

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <AnimatePresence>
        {pending && (
          <motion.div
            key={pending.id}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onMouseDown={() => close(false)}
            style={{ position: 'fixed', inset: 0, zIndex: 99998, background: 'rgba(var(--scrim-rgb), 0.72)', backdropFilter: 'var(--blur-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'calc(20px + var(--mc-safe-top)) calc(20px + var(--mc-safe-right)) calc(20px + var(--mc-safe-bottom) + var(--kb, 0px)) calc(20px + var(--mc-safe-left))' }}
          >
            <motion.div
              ref={boxRef}
              initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }}
              role="alertdialog" aria-modal="true"
              aria-labelledby={pending.title ? titleId : undefined} aria-label={pending.title ? undefined : 'Confirm'} aria-describedby={messageId}
              onMouseDown={e => e.stopPropagation()}
              style={{ width: 400, maxWidth: '100%', maxHeight: '100%', overflowY: 'auto', background: 'var(--bg-3)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: 26 }}
            >
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', marginBottom: 20 }}>
                <div style={{ width: 38, height: 38, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: pending.danger ? 'rgba(248,113,113,0.12)' : 'rgba(var(--ink-rgb), 0.06)', color: pending.danger ? 'var(--danger)' : 'var(--fg-muted)' }}>
                  <AlertTriangle size={16} />
                </div>
                <div>
                  {pending.title && <div id={titleId} style={{ fontFamily: 'var(--display)', fontSize: '1.15rem', letterSpacing: '-0.02em', marginBottom: 6, color: 'var(--fg-strong)' }}>{pending.title}</div>}
                  <div id={messageId} style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--fg-muted)' }}>{pending.message}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button onClick={() => close(false)} style={{ padding: '10px 16px', background: 'transparent', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, color: 'var(--fg-muted)', cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>
                  {pending.cancelLabel || 'CANCEL'}
                </button>
                <button autoFocus onClick={() => close(true)} style={{ padding: '10px 18px', background: pending.danger ? '#f87171' : 'var(--accent)', border: 'none', borderRadius: 8, color: pending.danger ? '#160606' : 'var(--bg)', cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', fontWeight: 700 }}>
                  {pending.confirmLabel || 'CONFIRM'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  return useContext(ConfirmContext).confirm;
}
