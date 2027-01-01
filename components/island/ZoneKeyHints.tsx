'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import s from './zone-key-hints.module.css';

export interface ZoneKeyHint { key: string; label: string }

/**
 * While the keys layer is up, the thing under the pointer (or the selected
 * thing) shows which key does what to it, right beside it, so the mouse picks
 * the thing and the keyboard acts on it without a trip to the island. The
 * keys are the deck's own digits; this only says them where you are looking.
 */
export function ZoneKeyHints({ hints, show }: { hints: ZoneKeyHint[]; show: boolean }) {
  const [box, setBox] = useState<{ top: number; left: number; inside: boolean } | null>(null);

  const place = () => {
    const el = document.querySelector<HTMLElement>('[data-mc-zone="selected"]') ?? document.querySelector<HTMLElement>('[data-mc-zone="hover"]');
    if (!el) { setBox(null); return; }
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    // Just inside the thing's top-right corner; kept on screen and above the island.
    // Beside the thing when there is room, else inside its top-right corner.
    const outside = r.right + 236 < vw;
    const left = outside ? r.right + 8 : Math.max(8, Math.min(r.right - 8, vw - 8));
    const top = Math.max(8, Math.min(Math.max(r.top, 8) + 8, window.innerHeight - 160));
    setBox({ top, left, inside: !outside });
  };

  const active = show && hints.length > 0;
  useEffect(() => {
    if (!active) return;
    const raf = requestAnimationFrame(place);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [active, hints]);

  if (typeof document === 'undefined' || !active || !box || hints.length === 0) return null;
  return createPortal(
    <ul className={s.hints} style={box.inside ? { top: box.top, right: window.innerWidth - box.left } : { top: box.top, left: box.left }} aria-hidden data-testid="zone-key-hints">
      {hints.map((h) => (<li key={h.key + h.label}><kbd>{h.key}</kbd><span>{h.label}</span></li>))}
    </ul>,
    document.body,
  );
}
