'use client';

import React from 'react';
import Link from 'next/link';
import p from './primitives.module.css';

/**
 * The suite's chip/pill, narrowed by Run B part 3 to one job: a filter or
 * choice token inside a labelled group (FilterBar, or a named choice group).
 * Not navigation (TabStrip), not state (DiscSwitch / SteppedDisc), not an
 * action (a verb button), not a tag (plain text). With `onClick` it says
 * whether it is pressed; with `href` whether it is current. Selected is
 * accent-tinted, never a second primary colour.
 */
interface ChipProps {
  children: React.ReactNode;
  selected?: boolean;
  size?: 'sm' | 'md';
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  className?: string;
  'aria-label'?: string;
}

export function Chip({ children, selected, size = 'md', href, onClick, disabled, title, className = '', ...rest }: ChipProps) {
  const classes = [p.chip, size === 'sm' ? p.chipSm : '', selected ? p.chipSelected : '', className].filter(Boolean).join(' ');
  if (href) {
    return (
      <Link href={href} className={classes} title={title} aria-current={selected ? 'true' : undefined} {...rest}>
        {children}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={classes} title={title} disabled={disabled} aria-pressed={!!selected} onClick={onClick} {...rest}>
        {children}
      </button>
    );
  }
  return (
    <span className={classes} title={title} {...rest}>
      {children}
    </span>
  );
}
