'use client';

import React from 'react';
import { motion } from 'framer-motion';
import p from './primitives.module.css';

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
  const segmentClass = size === 'lg' ? p.segmentLg : size === 'md' ? p.segmentMd : p.segmentSm;
  return (
    <div role="group" aria-label={label} className={p.segmented}>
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
