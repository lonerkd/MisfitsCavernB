'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

/** The violet pill under an empty state on the jobs board: a button, or a link when it takes you somewhere. */
export function EmptyAction({ onClick, href, children }: { onClick?: () => void; href?: string; children: ReactNode }) {
  const style = {
    display: 'inline-block', padding: '10px 22px', borderRadius: 9999, background: 'color-mix(in srgb, var(--jobs-color) 15%, transparent)', border: '1px solid color-mix(in srgb, var(--jobs-color) 30%, transparent)',
    color: 'var(--jobs-text)', cursor: 'pointer', textDecoration: 'none', fontFamily: 'var(--mono)', fontSize: 'max(8.5px, var(--mc-min-font, 0px))',
    letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)',
  } as const;
  return href ? <Link href={href} style={style}>{children}</Link> : <button type="button" onClick={onClick} style={style}>{children}</button>;
}
