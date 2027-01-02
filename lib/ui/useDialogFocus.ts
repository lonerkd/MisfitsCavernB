'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { focusDialogOnOpen } from './dialogFocus';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * The keyboard contract of a panel that is not the shared `Modal` (a sheet, a side panel, a lightbox): while it is open, focus moves into it
 * (the panel itself, or a `data-autofocus` field), Tab and Shift+Tab stay inside it, Escape closes it, and focus goes back to whatever had it
 * when the panel opened. `Modal` does the same for its own dialogs; this is for the ones that draw themselves.
 * `onClose` may change on every render: it is read from a ref, so only opening and closing move focus.
 */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, open: boolean, onClose: () => void): void {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    focusDialogOnOpen(el);
    const onKey = (e: KeyboardEvent) => {
      // A dialog opened on top of this one handles its own keys while it is up.
      const top = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"],[role="alertdialog"]')).pop();
      if (top && el && top !== el && !el.contains(top)) return;
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); return; }
      if (e.key !== 'Tab' || !el) return;
      const list = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => !n.hasAttribute('disabled'));
      if (!list.length) { e.preventDefault(); return; }
      const first = list[0], last = list[list.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || at === el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
      else if (!el.contains(at)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); opener?.focus?.(); };
  }, [open, ref]);
}
