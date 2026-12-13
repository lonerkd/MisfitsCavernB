'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import p from './primitives.module.css';

export interface TabOption<T extends string> {
  value: T;
  label: React.ReactNode;
  href?: string;
  disabled?: boolean;
  title?: string;
  'aria-label'?: string;
}

/**
 * The navigation language (Run B part 3, spec §7): one row of section tabs,
 * underlined where you are. Deliberately not pills — a pill row means filter
 * or choice, so moving between places must not borrow that shape. One strip
 * per surface; never duplicated by a second pill row saying the same thing.
 */
export function TabStrip<T extends string>({ label, value, onChange, options, className = '', style, fill = false }: {
  label: string;
  /** Share the strip's width between the tabs, for a narrow panel where a few short tabs must all show (none cut off). */
  fill?: boolean;
  value: T;
  onChange?: (value: T) => void;
  options: readonly TabOption<T>[];
  className?: string;
  style?: React.CSSProperties;
}) {
  // On a phone the strip scrolls sideways; the open tab is kept in view, so a
  // deep link to a later section never lands with its tab off-screen.
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const open = stripRef.current?.querySelector('[aria-selected="true"]');
    if (open && 'scrollIntoView' in open) open.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [value]);
  return (
    <div ref={stripRef} role="tablist" aria-label={label} className={`${p.tabStrip} ${fill ? p.tabStripFill : ''} ${className}`.replace(/\s+/g, ' ').trim()} style={style}>
      {options.map((option) => {
        const on = option.value === value;
        const classes = `${p.tab} ${on ? p.tabOn : ''}`.trim();
        if (option.href) {
          return (
            <Link
              key={option.value}
              href={option.href}
              role="tab"
              aria-selected={on}
              aria-current={on ? 'true' : undefined}
              aria-label={option['aria-label']}
              title={option.title}
              className={classes}
            >
              {option.label}
            </Link>
          );
        }
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={on}
            aria-label={option['aria-label']}
            title={option.title}
            disabled={option.disabled}
            className={classes}
            onClick={() => onChange?.(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
