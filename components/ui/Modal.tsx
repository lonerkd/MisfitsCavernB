'use client';

import { DUR, EASE_EXPO } from '@/lib/ui/motion';

import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { Button } from './Button';
import { lockScroll } from '@/lib/ui/scrollLock';
import { focusDialogOnOpen } from '@/lib/ui/dialogFocus';
import { usePhoneLayout } from '@/lib/os/usePhone';
import p from './primitives.module.css';

/**
 * The suite's one dialog chrome (design upgrade Wave 2): frosted panel over
 * the scrim token at --z-modal, so no dialog hides under the dock and none
 * invents its own veil. `sheet` is the same chrome anchored to the bottom
 * edge (the phone shape). Labelled dialog, Escape and backdrop close, focus
 * moves in on open, stays inside, and returns to the opener on close.
 * `size` picks the width: `sm` (the default, a question or a short form),
 * `md` (a list or a form with rows; `wide` is its old name) and `lg` (a
 * library grid or a viewer beside its details). A large dialog scrolls under
 * a title and buttons that stay in view. The Studio's own Modal folded into
 * this one on 2027-01-01 (design upgrade 3.72): there is one dialog chrome.
 */
export function Modal({
  title, eyebrow, onClose, children, actions, variant = 'modal', wide, size, closeLabel,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: React.ReactNode;
  /** The dialog's buttons, right-aligned under the body. */
  actions?: React.ReactNode;
  variant?: 'modal' | 'sheet';
  /** @deprecated The same as size="md". */
  wide?: boolean;
  size?: 'sm' | 'md' | 'lg';
  closeLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useLayoutEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () => Array.from(
      el?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? [],
    ).filter((n) => !n.hasAttribute('disabled'));
    focusDialogOnOpen(el);
    const onKey = (e: KeyboardEvent) => {
      // A dialog opened inside this one handles its own keys while it is up.
      if (el?.querySelector('[role="dialog"][aria-modal="true"]') || document.querySelector('[role="alertdialog"][aria-modal="true"]')) return;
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

  // While the phone keyboard is up the dialog lives in what is still visible:
  // iOS does not shrink the layout viewport for it (same fix as the Studio modal).
  const phone = usePhoneLayout();
  const typing = phone.typing;
  useEffect(() => {
    if (!typing) return;
    const t = setTimeout(() => (document.activeElement as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest' }), 60);
    return () => clearTimeout(t);
  }, [typing, phone.height]);

  const titleId = `modal-${title.replace(/\W+/g, '-').toLowerCase()}`;
  const sheet = variant === 'sheet';
  const width = size ?? (wide ? 'md' : 'sm');
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className={`${p.backdrop} ${sheet ? p.backdropSheet : ''}`}
      style={typing ? { top: phone.offset, bottom: 'auto', height: phone.height, alignItems: 'flex-start', padding: 8 } : undefined}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        ref={ref}
        role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        initial={sheet ? { y: 24, opacity: 0 } : { scale: 0.97, y: 8, opacity: 0 }}
        animate={sheet ? { y: 0, opacity: 1 } : { scale: 1, y: 0, opacity: 1 }}
        exit={sheet ? { y: 24, opacity: 0 } : { scale: 0.97, opacity: 0 }}
        transition={{ duration: DUR.base, ease: EASE_EXPO }}
        className={`${p.panel} ${width === 'md' ? p.panelWide : ''} ${width === 'lg' ? p.panelLarge : ''} ${sheet ? p.panelSheet : ''}`}
        data-size={width}
        style={typing ? { maxHeight: phone.height - 16 } : undefined}
      >
        <div className={p.modalHead}>
          <div>
            {eyebrow && <div className={p.modalEyebrow}>{eyebrow}</div>}
            <h2 id={titleId} className={p.modalTitle}>{title}</h2>
          </div>
          <Button variant="icon" size="sm" className={p.modalClose} onClick={onClose} aria-label={closeLabel ?? `Close ${title}`}>
            <X size={16} aria-hidden />
          </Button>
        </div>
        {children}
        {actions && <div className={p.modalActions}>{actions}</div>}
      </motion.div>
    </motion.div>,
    document.body,
  );
}

/** The bottom-anchored shape of the same chrome. */
export function Sheet(props: Omit<React.ComponentProps<typeof Modal>, 'variant'>) {
  return <Modal {...props} variant="sheet" />;
}
