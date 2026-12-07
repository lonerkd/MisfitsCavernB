'use client';

import React from 'react';
import { motion } from 'framer-motion';

export interface SegmentOption<T extends string> { value: T; label: React.ReactNode }

/**
 * One choice of a few, shown as a pill with the chosen segment lifted (extracted from the Jobs board's Open / My Jobs switch so
 * the suite's other two-or-three-way switches can share it). Buttons that say which is pressed, so a screen reader hears the choice
 * and a spec can click it by name. `layoutId` must be unique per switch on a page (the pill slides between segments).
 */
export function SegmentedControl<T extends string>({ options, value, onChange, label, layoutId }: {
  options: readonly SegmentOption<T>[]; value: T; onChange: (v: T) => void; label: string; layoutId: string;
}) {
  return (
    <div role="group" aria-label={label} style={{
      display: 'flex', alignItems: 'center', gap: 2, background: 'rgba(var(--ink-rgb), 0.03)',
      border: '1px solid rgba(var(--ink-rgb), 0.06)', borderRadius: 9999, padding: '3px 4px',
    }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <motion.button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)} style={{
            position: 'relative', padding: '6px 14px', minHeight: 32, borderRadius: 9999, background: 'transparent', border: 'none', cursor: 'pointer',
            fontFamily: 'var(--mono)', fontSize: 'max(8.5px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)',
            color: on ? 'var(--fg)' : 'var(--fg-dim)', transition: 'color 0.2s',
          }}>
            {on && (
              <motion.div layoutId={layoutId} transition={{ type: 'spring', stiffness: 500, damping: 36 }} style={{
                position: 'absolute', inset: 0, borderRadius: 9999, zIndex: -1,
                background: 'var(--accent-dim)', border: '1px solid rgba(var(--ink-rgb), 0.12)',
              }} />
            )}
            {o.label}
          </motion.button>
        );
      })}
    </div>
  );
}
