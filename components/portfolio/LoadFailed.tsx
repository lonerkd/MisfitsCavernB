import React from 'react';
import { Button } from '@/components/ui/Button';

/** A read that failed: said as one, with a way to try again. Never drawn as "nothing there". */
export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" style={{ display: 'grid', gap: 10, justifyItems: 'start', padding: '16px 0', color: 'var(--danger)', fontFamily: 'var(--mono)', fontSize: 12 }}>
      <span>Could not load {what}. Check your connection.</span>
      <Button variant="quiet" size="sm" onClick={onRetry}>Try again</Button>
    </div>
  );
}
