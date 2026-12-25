import React from 'react';
import { Skeleton } from './Skeleton';
import styles from './breadcrumb.module.css';

/**
 * Where you are, on one line with one baseline. Every crumb may shrink to an ellipsis; a `truncate` crumb (a name a person
 * typed) gives up its room first. With nothing to show it renders nothing.
 */
export function Breadcrumb({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  if (React.Children.toArray(children).length === 0) return null;
  return (
    <nav className={`${styles.crumbs} ${className}`.trim()} aria-label="Breadcrumb">
      <ol>{children}</ol>
    </nav>
  );
}

export function Crumb({ children, truncate, current, state }: {
  children?: React.ReactNode;
  truncate?: boolean;
  current?: boolean;
  /** The name behind this crumb is still being read, or could not be. */
  state?: 'loading' | 'error';
}) {
  const content = state === 'loading' ? <span role="img" aria-label="Loading"><Skeleton width={72} height={12} radius="sm" /></span> : state === 'error' ? 'Could not load' : children;
  return (
    <li className={truncate ? styles.long : undefined} aria-busy={state === 'loading' || undefined}>
      {current ? <span aria-current="page">{content}</span> : content}
    </li>
  );
}
