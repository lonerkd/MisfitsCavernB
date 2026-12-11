import React from 'react';
import b from './progressBar.module.css';

export type ProgressTone = 'accent' | 'phase' | 'ok' | 'violet' | 'danger';

/** Role 5: a determinate bar with real values — never a faked percentage.
 *  One track, one fill, one easing; the tone says whose progress it is
 *  (phase = the project phase's own colour). `meter` is for a capacity
 *  (pages on a day) rather than progress toward done. */
export function ProgressBar({ value, max, label, tone = 'accent', size = 'md', meter = false, decorative = false, valueText, className, style }: {
  value: number;
  max: number;
  /** What is progressing, read by a screen reader. */
  label: string;
  tone?: ProgressTone;
  /** sm 3px · md 4px · lg 6px. */
  size?: 'sm' | 'md' | 'lg';
  meter?: boolean;
  /** The same count is already in words beside it: hide the bar from assistive tech. */
  decorative?: boolean;
  valueText?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div
      className={className ? `${b.track} ${className}` : b.track}
      data-size={size}
      data-tone={tone}
      {...(decorative ? { 'aria-hidden': true } : {
        role: meter ? 'meter' : 'progressbar',
        'aria-label': label,
        'aria-valuemin': 0,
        'aria-valuemax': max,
        'aria-valuenow': Math.min(Math.max(0, value), max),
        'aria-valuetext': valueText,
      })}
      style={style}
    >
      <div className={b.fill} style={{ width: `${ratio * 100}%` }} />
    </div>
  );
}
