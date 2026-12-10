'use client';

import React from 'react';
import Link from 'next/link';
import p from './primitives.module.css';

/**
 * The suite's card (design upgrade Wave 2). A surface when it just holds
 * things; when it acts, the whole card is the button (owner, Dec 3) — pass
 * `onClick` or `href` and the card itself is the control, not a small
 * "Open" in its corner.
 */
interface CardProps {
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  'aria-label'?: string;
  'aria-pressed'?: boolean;
  'aria-checked'?: boolean;
  role?: string;
}

export function Card({ children, size = 'md', selected, href, onClick, disabled, className = '', style, ...rest }: CardProps) {
  const classes = [p.card, size === 'sm' ? p.cardSm : size === 'lg' ? p.cardLg : '', selected ? p.cardSelected : '', className]
    .filter(Boolean).join(' ');
  if (href) {
    return (
      <Link href={href} className={classes} style={style} {...rest}>
        {children}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={classes} style={style} disabled={disabled} onClick={onClick} {...rest}>
        {children}
      </button>
    );
  }
  return (
    <div className={classes} style={style} {...rest}>
      {children}
    </div>
  );
}
