'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { useDeviceValue, writeDeviceValue } from '@/lib/hooks/useDeviceValue';
import { RotateCw } from 'lucide-react';
import { usePhoneLayout } from '@/lib/os/usePhone';
import { Button } from '@/components/ui/Button';
import w from './WideView.module.css';

/** The device remembers that the hint was read (a device-level fact, so localStorage: RULES 3). */
const hintKey = (id: string) => `mc-wide-hint:${id}`;

/** Pure: the margins that take a box from its parent's edges to the screen's, keeping the safe areas (a notch held sideways). */
export function edgeMargins(parent: { left: number; right: number }, viewport: number, inset = { left: 0, right: 0 }): { marginLeft: number; marginRight: number } {
  return { marginLeft: Math.min(0, inset.left - parent.left), marginRight: Math.min(0, inset.right - (viewport - parent.right)) };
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
  const [edges, setEdges] = useState<{ marginLeft: number; marginRight: number } | null>(null);
  const sideways = phone && landscape;

  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!sideways || !parent) return;
    const measure = () => setEdges(edgeMargins(parent.getBoundingClientRect(), document.documentElement.clientWidth, safeInsets()));
    // The observer reports the parent's size as soon as it starts watching, so the first measure needs no call of its own.
    if (typeof ResizeObserver === 'undefined') { requestAnimationFrame(measure); return; }
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    window.addEventListener('resize', measure);
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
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
