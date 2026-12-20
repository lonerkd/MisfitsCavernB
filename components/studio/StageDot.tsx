import React from 'react';

/**
 * The rail's progress dot (3.75 item 6): "● 3/12" with its meaning said where a person looks, not only in an
 * aria-label on a span (which assistive tech ignores): a tooltip for sight, and the whole sentence for a screen reader.
 */
export function StageDot({ label, done, total }: { label: string; done: number; total: number }) {
  const sentence = `Current stage ${label}: ${done} of ${total} steps done`;
  return (
    <span title={sentence} style={{ marginLeft: 'auto', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
      <span aria-hidden>● {done}/{total}</span>
      <span className="sr-only">{sentence}</span>
    </span>
  );
}
