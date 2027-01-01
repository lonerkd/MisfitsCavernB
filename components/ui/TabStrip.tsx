'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import p from './primitives.module.css';
import { useEdgeFades } from './fades';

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
export function TabStrip<T extends string>({ label, value, onChange, options, className = '', style, fit = false }: {
  /** Every tab shares the row and stays visible (narrow rails); no sideways scroll. */
  fit?: boolean;
  label: string;
  value: T;
  onChange?: (value: T) => void;
  options: readonly TabOption<T>[];
  className?: string;
  style?: React.CSSProperties;
}) {
  // On a phone the strip scrolls sideways; the open tab is kept in view, so a
  // deep link to a later section never lands with its tab off-screen.
  const stripRef = useRef<HTMLDivElement>(null);
  // The right-edge fade (and left, once scrolled): a strip that hides tabs
  // must say so — the second tab row cut its last tab off with no signal
  // (owner, Dec 12). `fit` strips never scroll, so they never fade.
  const { ref: fadeRef, left: fadeLeft, right: fadeRight } = useEdgeFades<HTMLDivElement>();
  // Stable: an inline ref is a new function every render, so React detaches and re-attaches it and the fade hook's setState loops.
  const setStrip = useCallback((el: HTMLDivElement | null) => { stripRef.current = el; fadeRef(el); }, [fadeRef]);
  useEffect(() => {
    // Only the strip scrolls sideways: scrollIntoView would also move the window (and with html's smooth
    // scrolling, pull the whole page to a strip mounted below the fold).
    const strip = stripRef.current;
    const open = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!strip || !open) return;
    const s = strip.getBoundingClientRect(), o = open.getBoundingClientRect();
    if (o.left < s.left) strip.scrollLeft -= s.left - o.left;
    else if (o.right > s.right) strip.scrollLeft += o.right - s.right;
  }, [value]);
  return (
    <div ref={setStrip} role="tablist" aria-label={label}
      data-more-left={!fit && fadeLeft || undefined} data-more-right={!fit && fadeRight || undefined}
      className={`${p.tabStrip} ${fit ? p.tabStripFit : 'mc-edge-fade'} ${className}`.trim()} style={style}>
      {options.map((option) => {
        const on = option.value === value;
        const classes = `${p.tab} ${fit ? p.tabFit : ''} ${on ? p.tabOn : ''}`.trim();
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
              // A tab with an address and a handler moves in place on a plain click; a modified click (new tab) is the browser's.
              onClick={onChange ? (e) => {
                if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onChange(option.value);
              } : undefined}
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
