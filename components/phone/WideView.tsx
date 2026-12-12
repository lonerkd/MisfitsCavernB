'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { useDeviceValue, writeDeviceValue } from '@/lib/hooks/useDeviceValue';
import { RotateCw } from 'lucide-react';
import { usePhoneLayout } from '@/lib/os/usePhone';
import { Button } from '@/components/ui/Button';
import w from './WideView.module.css';

/** The device remembers that the hint was read (a device-level fact, so localStorage: RULES 3). */
const hintKey = (id: string) => `mc-wide-hint:${id}`;

type Margins = { marginLeft: number; marginRight: number };

/**
 * Pure: the margins that take a box to the screen's edges, keeping the safe areas (a notch held sideways). It reads the box
 * itself with the margins it has now, so it holds whatever the parent is (a padded panel, a centred column): at the edges
 * already, it returns the margins it was given.
 */
export function edgeMargins(box: { left: number; right: number }, current: Margins, viewport: number, inset = { left: 0, right: 0 }): Margins {
  return {
    marginLeft: Math.min(0, current.marginLeft + inset.left - box.left),
    marginRight: Math.min(0, current.marginRight - (viewport - inset.right - box.right)),
  };
}

/** The body's own side padding, which on a phone held sideways is the notch / Dynamic Island rail and the far safe area (globals.css). */
const safeInsets = () => {
  const cs = getComputedStyle(document.body);
  return { left: parseFloat(cs.paddingLeft) || 0, right: parseFloat(cs.paddingRight) || 0 };
};

/**
 * A view whose rows need width: the stripboard's days, the day out of days (BACKLOG 3.41; plan "phone experience" §5: offer them
 * as "turn your phone" views, not squeezed ones). On a phone held upright it says once that the view reads better sideways; held
 * sideways it reaches the screen's edges, past the page's own padding, so more days fit. On a desk it is a plain wrapper.
 */
export function WideView({ id, what, children }: { id: string; what: string; children: React.ReactNode }) {
  const { phone, landscape } = usePhoneLayout();
  const ref = useRef<HTMLDivElement>(null);
  const seen = useDeviceValue(hintKey(id)) === '1';
  const [edges, setEdges] = useState<Margins | null>(null);
  const sideways = phone && landscape;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!sideways || !el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const next = edgeMargins(el.getBoundingClientRect(), { marginLeft: parseFloat(cs.marginLeft) || 0, marginRight: parseFloat(cs.marginRight) || 0 },
        document.documentElement.clientWidth, safeInsets());
      setEdges((was) => (was && Math.abs(was.marginLeft - next.marginLeft) < 0.5 && Math.abs(was.marginRight - next.marginRight) < 0.5 ? was : next));
    };
    // The observer reports a size as soon as it starts watching, so the first measure needs no call of its own. The box itself
    // (its width changes once the margins apply, which settles it) and its parent (the page around it moving) are both watched.
    if (typeof ResizeObserver === 'undefined') { requestAnimationFrame(measure); return; }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.parentElement) ro.observe(el.parentElement);
    // Turned the other way round the width stays and the notch changes side, so the turn itself is a reason to measure.
    const turned = () => requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', turned);
    screen.orientation?.addEventListener?.('change', turned);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', turned);
      screen.orientation?.removeEventListener?.('change', turned);
    };
  }, [sideways]);

  // Private mode may refuse the write: the note then just shows again next time.
  const gotIt = () => writeDeviceValue(hintKey(id), '1');

  return (
    <div ref={ref} className={w.wide} data-wide={phone ? (landscape ? 'sideways' : 'upright') : undefined} style={sideways && edges ? edges : undefined}>
      {phone && !landscape && !seen && (
        <div className={w.hint} role="note">
          <RotateCw aria-hidden className={w.icon} />
          <span className={w.text}>Turn your phone sideways to see {what} across the whole screen.</span>
          <Button variant="quiet" size="sm" onClick={gotIt}>Got it</Button>
        </div>
      )}
      {children}
    </div>
  );
}
