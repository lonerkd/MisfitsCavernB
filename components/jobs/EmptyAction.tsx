'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';

/** The action under an empty state on the jobs board: a button, or a link when it takes you somewhere. */
export function EmptyAction({ onClick, href, children }: { onClick?: () => void; href?: string; children: ReactNode }) {
  return <Button variant="quiet" size="sm" href={href} onClick={onClick}>{children}</Button>;
}
