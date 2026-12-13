'use client';

import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { usePhoneLayout } from '@/lib/os/usePhone';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { InlineSpinner } from '@/components/ui/Loading';
import s from './studio.module.css';
import { lockScroll } from '@/lib/ui/scrollLock';
import { focusDialogOnOpen } from '@/lib/ui/dialogFocus';

export const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(' ');

export function SectionHeader({ id, title, subtitle, actions }: { id?: string; title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className={s.header}>
      <div>
        <h2 id={id} className={s.title}>{title}</h2>
        {subtitle && <p className={s.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={s.actions}>{actions}</div>}
    </div>
  );
}

export function StatusPill({ tone, children, title }: { tone: 'ok' | 'busy' | 'error' | 'idle'; children: React.ReactNode; title?: string }) {
  const toneClass = tone === 'ok' ? s.statusOk : tone === 'busy' ? s.statusBusy : tone === 'error' ? s.statusError : undefined;
  return (
    <span className={cx(s.status, toneClass)} title={title} role="status">
      {tone === 'busy' ? <InlineSpinner /> : <span className={s.dot} aria-hidden />}
      {children}
    </span>
  );
}

// The Studio's switch is the suite's disc (components/ui/DiscSwitch.tsx): one look for every on/off.
export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean; title?: string }) {
  return <DiscSwitch on={on} onChange={onChange} label={label} disabled={disabled} />;
}

export function ErrorBar({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={s.error} role="alert">
      <span>{message}</span>
      {onRetry && <button type="button" className={cx(s.btn, s.small)} onClick={onRetry}>Retry</button>}
    </div>
  );
}

/**
 * Accessible modal: labelled dialog, Escape and backdrop close, focus moves in
 * on open and returns to the opener on close, Tab stays inside.
 */
export function Modal({ title, onClose, children, actions, narrow, compact }: { title: string; onClose: () => void; children: React.ReactNode; actions?: React.ReactNode; narrow?: boolean; /** Keep the title and its buttons on one short row, also on a phone. */ compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useLayoutEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () => Array.from(el?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter((n) => !n.hasAttribute('disabled'));
    focusDialogOnOpen(el);
    const onKey = (e: KeyboardEvent) => {
      // A dialog opened inside this one (a report, say) handles its own keys while it is up.
      if (el?.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== 'Tab') return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    const unlock = lockScroll();
    return () => {
      document.removeEventListener('keydown', onKey, true);
      unlock();
      opener?.focus?.();
    };
  }, []);

  const titleId = `modal-${title.replace(/\W+/g, '-').toLowerCase()}`;
  // While the phone keyboard is up the dialog lives in what is still visible: iOS does not shrink the layout viewport for it, so a
  // modal sized to 100dvh and centred ran under the keyboard and hid the field being typed in (worst in landscape, where it covers most of the screen).
  const phone = usePhoneLayout();
  const typing = phone.typing;
  useEffect(() => {
    if (!typing) return;
    const t = setTimeout(() => (document.activeElement as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest' }), 60);
    return () => clearTimeout(t);
  }, [typing, phone.height]);
  return createPortal(
    <div className={s.backdrop} style={typing ? { top: phone.offset, bottom: 'auto', height: phone.height, alignItems: 'flex-start', padding: 8 } : undefined} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={cx(s.page, s.modal, narrow && s.modalNarrow)} style={typing ? { maxHeight: phone.height - 16 } : undefined}>
        <div className={cx(s.modalHead, compact && s.modalHeadCompact)}>
          <div id={titleId} className={s.modalTitle}>{title}</div>
          <div className={s.actions}>
            {actions}
            <button type="button" className={s.iconBtn} onClick={onClose} aria-label="Close"><X size={16} /></button>
          </div>
        </div>
        <div className={s.modalBody}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
