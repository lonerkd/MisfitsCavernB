'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import p from './primitives.module.css';
import { useEdgeFades } from './fades';

export interface SegmentOption<T extends string> { value: T; label: React.ReactNode }

/**
 * One choice of a few, shown as a pill with the chosen segment lifted.
 * Buttons that say which is pressed, so a screen reader hears the choice
 * and a spec can click it by name. `layoutId` must be unique per switch on
 * a page (the pill slides between segments). Sentence case at 12px+ — the
 * old 8.5px tracked capitals were below the floor and read as a foreign
 * language next to the rest of the suite (design upgrade Wave 2).
 * Container heights are the control scale: sm 32, md 40, lg 44.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, label, layoutId, size = 'sm' }: {
  options: readonly SegmentOption<T>[]; value: T; onChange: (v: T) => void; label: string; layoutId: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  // A long set scrolls inside its pill; it dissolves at an edge that still hides a choice (as TabStrip does), and the chosen one is kept in view.
  const ref = useRef<HTMLDivElement>(null);
  const { ref: fadeRef, left: fadeLeft, right: fadeRight } = useEdgeFades<HTMLDivElement>();
  const setEl = useCallback((el: HTMLDivElement | null) => { ref.current = el; fadeRef(el); }, [fadeRef]);
  useEffect(() => {
    // Only the pill scrolls sideways: scrollIntoView would also move the window (and with html's smooth
    // scrolling, pull the whole page to a control mounted below the fold, e.g. Settings › Agents).
    const strip = ref.current;
    const open = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!strip || !open) return;
    const s = strip.getBoundingClientRect(), o = open.getBoundingClientRect();
    if (o.left < s.left) strip.scrollLeft -= s.left - o.left;
    else if (o.right > s.right) strip.scrollLeft += o.right - s.right;
  }, [value]);
  const segmentClass = size === 'lg' ? p.segmentLg : size === 'md' ? p.segmentMd : p.segmentSm;
  return (
    <div ref={setEl} role="group" aria-label={label} data-more-left={fadeLeft || undefined} data-more-right={fadeRight || undefined} className={`${p.segmented} mc-edge-fade`}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)}
            className={`${p.segment} ${segmentClass} ${on ? p.segmentOn : ''}`}
          >
            {on && (
              <motion.span
                layoutId={layoutId} aria-hidden
                transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                className={p.segmentPill}
              />
            )}
            <span className={p.segmentLabel}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
