'use client';

import { useEffect, useState } from 'react';
import { barAside, keyboardSeen, usePhoneLayout, type BarAside } from '@/lib/os/usePhone';

/** Is this a thing you type into? */
export const isTypable = (el: Element | null): boolean => {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  return el instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image'].includes(el.type);
};

/** The nearest ancestor that scrolls vertically (a modal, the Lounge thread…), or null for the page itself. */
export function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return null;
}

/**
 * Pure: how far to scroll so a field is clear of the keyboard and the top edge — the SMALLEST move that
 * clears it, never a jump to the middle. Centring (the old model) moved the page by hundreds of pixels for
 * a field a few pixels under the keyboard, and the focus reveal plus the settle reveal each centred again
 * against a still-moving visual viewport: the up/down glitch on every tap between boxes (owner, Dec 12).
 * The visible area is [top, top + height]; a field below it scrolls up just until its foot clears the
 * keyboard by `margin`, a field above it scrolls down just until its head clears the top, and a field
 * taller than the visible strip anchors by its head (the caret line the person tapped). 0 when it is
 * already comfortably in view — which is also what makes a second, settle-time reveal a no-op.
 */
export function scrollToReveal(field: { top: number; bottom: number }, visible: { top: number; height: number }, margin = 16): number {
  const lo = visible.top + margin, hi = visible.top + visible.height - margin;
  if (field.top >= lo && field.bottom <= hi) return 0;
  if (field.bottom - field.top > hi - lo) return Math.round(field.top - lo);
  if (field.bottom > hi) return Math.round(field.bottom - hi);
  return Math.round(field.top - lo);
}

/**
 * Makes every page keyboard-safe on a phone. iOS never shrinks the layout viewport for the keyboard, so a field near the bottom
 * ends up under it and the page cannot scroll far enough. While the keyboard is up this (1) marks the page (`html[data-typing]`,
 * which the island and tab bar read) and publishes its height as `--kb`, which the page's scroll area uses as bottom padding
 * (globals.css), and (2) anchors a field you tap clear of the keyboard with the smallest move once the visible height has settled.
 * On a phone it also publishes `--vvh`: where the visible area actually ends, in layout-viewport coordinates (the visual
 * viewport's height plus its offset). Full-height rooms (the Lounge) are sized from it, so the room ends at the keyboard's top
 * edge however the browser reports the keyboard — overlaid on the layout viewport, or resizing it (an in-app webview, the
 * installed app), where a height derived from `100dvh` minus the covered amount can silently read as no keyboard at all.
 */
export function PhoneKeyboard() {
  const phone = usePhoneLayout();

  // Step-aside is led by focus, not by the measured keyboard (barAside): the covered height only exists once
  // the keyboard has risen, and waiting for it dragged the bottom bar up with the rise before it dropped
  // behind the keyboard — the drag-then-fall the owner filmed (Nov 26, 2026). The measurement still confirms
  // and releases through the same machine.
  const [aside, setAside] = useState<BarAside>('off');
  const seen = keyboardSeen(phone);
  useEffect(() => {
    if (!phone.phone) return;
    const read = () => setAside((prev) => barAside(prev, seen, isTypable(document.activeElement)));
    read();
    document.addEventListener('focusin', read);
    document.addEventListener('focusout', read);
    return () => { document.removeEventListener('focusin', read); document.removeEventListener('focusout', read); };
  }, [phone.phone, seen]);

  useEffect(() => {
    const root = document.documentElement;
    const typing = aside !== 'off';
    if (typing) root.setAttribute('data-typing', 'true'); else root.removeAttribute('data-typing');
    // --kb is the keyboard as the person sees it (keyboardSeen): panned all the way by iOS the covered
    // measure reads 0 with the keyboard fully up, and everything lifted by --kb (the Lounge thread
    // panel, toasts, modal feet) dropped back under it.
    root.style.setProperty('--kb', typing ? `${seen}px` : '0px');
    if (phone.phone) root.style.setProperty('--vvh', `${phone.height + phone.offset}px`);
    else root.style.removeProperty('--vvh');
    return () => { root.removeAttribute('data-typing'); root.style.removeProperty('--kb'); root.style.removeProperty('--vvh'); };
  }, [aside, seen, phone.phone, phone.height, phone.offset]);

  useEffect(() => {
    if (!phone.phone) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // One anchoring per focus, against the settled viewport. The old model revealed on focus (350 ms)
    // AND again when the rise settled, smooth-scrolling both times while iOS was also panning the
    // visual viewport — three movers, one field, the up/down hunt. Now: focus arms one settle check;
    // a reveal only happens once the visible height has stopped moving, it is instant (a smooth scroll
    // is a second animation fighting the pan), and scrollToReveal's smallest-move math makes any
    // repeat a no-op. Blur or a new focus cancels whatever was armed, so a stale reveal can never
    // yank the page after the person has moved on. A rotation while typing re-arms the same check:
    // the height changes, settles, and the field is re-anchored once (the Lounge keyboard issue (769)'s rotate case).
    let armedFor: Element | null = null;
    let settledH = -1;
    const reveal = () => {
      const el = document.activeElement;
      if (!isTypable(el) || el !== armedFor) return;
      const vv = window.visualViewport;
      const r = (el as HTMLElement).getBoundingClientRect();
      // Rects are in layout-viewport coordinates; the visible area starts at the visual viewport's offset.
      // A tool strip riding above the keyboard takes room too: the field must clear it, not just the keyboard.
      const strip = document.querySelector('[role="toolbar"][aria-label="Writing tools"]');
      const stripH = strip ? strip.getBoundingClientRect().height : 0;
      const by = scrollToReveal({ top: r.top, bottom: r.bottom }, { top: vv?.offsetTop ?? 0, height: (vv?.height ?? window.innerHeight) - stripH });
      if (by === 0) return;
      // A field inside a scrolling container (a modal, a thread) scrolls that container; otherwise the page does.
      const box = scrollParent(el as HTMLElement);
      if (box) box.scrollBy({ top: by, behavior: 'auto' }); else window.scrollBy({ top: by, behavior: 'auto' });
    };
    const settle = () => {
      const h = window.visualViewport?.height ?? window.innerHeight;
      if (h === settledH) { settledH = -1; reveal(); return; }
      settledH = h;
      timer = setTimeout(settle, 120);
    };
    const arm = () => { clearTimeout(timer); settledH = -1; timer = setTimeout(settle, 120); };
    const onFocus = (e: FocusEvent) => {
      if (!isTypable(e.target as Element)) { armedFor = null; clearTimeout(timer); return; }
      armedFor = e.target as Element;
      arm();
    };
    const onBlur = () => {
      // Focus moving between fields fires focusout first; only a blur with nowhere typable next cancels.
      setTimeout(() => { if (!isTypable(document.activeElement)) { armedFor = null; clearTimeout(timer); } }, 0);
    };
    const onResize = () => { if (armedFor && isTypable(document.activeElement)) arm(); };
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onBlur);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onBlur);
      vv?.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      clearTimeout(timer);
    };
  }, [phone.phone]);

  // The focus ring is keyboard-only, suite-wide. Browsers match :focus-visible for script focus that
  // follows a tap (a sheet auto-focusing its close X on touch open wore the orange ring — owner shot,
  // Dec 12), so modality is tracked explicitly: html[data-input] names how the person last drove the
  // page, and globals.css shows the ring only for 'keyboard'. Pointer down = that pointer; a
  // navigation key (Tab, arrows, Home/End, PageUp/Down, Escape) = keyboard. Typing keys do not flip
  // it: tapping a field then typing must not ring the field.
  useEffect(() => {
    const root = document.documentElement;
    const pointer = (e: PointerEvent) => root.setAttribute('data-input', e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'mouse');
    const key = (e: KeyboardEvent) => {
      if (['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) root.setAttribute('data-input', 'keyboard');
    };
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', pointer, true); document.removeEventListener('keydown', key, true); root.removeAttribute('data-input'); };
  }, []);

  return null;
}
