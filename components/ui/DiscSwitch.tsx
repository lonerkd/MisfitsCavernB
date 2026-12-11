'use client';

// The Cavern's switch: a disc. Doctrine holds — every on/off is the disc,
// never a pill — but at row scale the old ring-with-a-centre-dot read as an
// eyeball (design audit, Dec 10). So the disc is a dial now: the lamp rides
// a track arc inside the ring, resting dim at seven o'clock when off and
// travelling to twelve, lit and grown, when on; a tick at twelve marks the
// destination. DiscSwitch also says the state in words beside the disc.
// The whole control is the touch target (44 pt tall on a phone).

import React from 'react';

export const DISC_SIZE = 28;

/** The disc itself, without a button: for a control that carries its own words (a toolbar chip) and wants the same lamp.
    `small` is the 18 px lamp for a chip; the default is the 28 px lamp of a switch row. */
export function Lamp({ on, lit = 'var(--accent)', small }: { on: boolean; lit?: string; small?: boolean }) {
  const size = small ? 18 : DISC_SIZE;
  const c = size / 2;
  const ringR = c - 1.5;
  const trackR = c - (small ? 4.5 : 6);
  const dot = on ? (small ? 5 : 7) : (small ? 3.5 : 5);
  // Seven o'clock off, twelve on — the lamp travels the arc between them.
  const angle = on ? -90 : 135;
  const rad = (angle * Math.PI) / 180;
  const dx = c + trackR * Math.cos(rad);
  const dy = c + trackR * Math.sin(rad);
  const arcStart = { x: c + trackR * Math.cos((135 * Math.PI) / 180), y: c + trackR * Math.sin((135 * Math.PI) / 180) };
  const arcEnd = { x: c, y: c - trackR };
  return (
    <span
      aria-hidden
      data-state={on ? 'on' : 'off'}
      style={{
        position: 'relative', display: 'inline-block', flexShrink: 0, width: size, height: size,
        borderRadius: '50%', boxSizing: 'border-box',
        background: on ? `color-mix(in srgb, ${lit} 16%, transparent)` : 'rgba(var(--ink-rgb), 0.04)',
        boxShadow: on ? `0 0 ${small ? 8 : 14}px color-mix(in srgb, ${lit} 45%, transparent)` : 'none',
        transition: 'background 0.2s, box-shadow 0.2s',
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
        <circle cx={c} cy={c} r={ringR} fill="none" strokeWidth={2}
          stroke={on ? lit : 'rgba(var(--ink-rgb), 0.28)'} style={{ transition: 'stroke 0.2s' }} />
        {/* The track the lamp travels, and the tick at its destination. */}
        <path d={`M ${arcStart.x} ${arcStart.y} A ${trackR} ${trackR} 0 0 1 ${arcEnd.x} ${arcEnd.y}`}
          fill="none" strokeWidth={small ? 1.5 : 2} strokeLinecap="round"
          stroke={on ? `color-mix(in srgb, ${lit} 55%, transparent)` : 'rgba(var(--ink-rgb), 0.16)'}
          style={{ transition: 'stroke 0.2s' }} />
        <line x1={c} y1={small ? 2.5 : 3.5} x2={c} y2={small ? 5 : 7} strokeWidth={small ? 1.5 : 2} strokeLinecap="round"
          stroke={on ? lit : 'rgba(var(--ink-rgb), 0.35)'} style={{ transition: 'stroke 0.2s' }} />
        <circle cx={dx} cy={dy} r={dot / 2} fill={on ? lit : 'var(--fg-dim)'}
          style={{ transition: 'cx 0.22s cubic-bezier(.3,.9,.3,1), cy 0.22s cubic-bezier(.3,.9,.3,1), r 0.22s, fill 0.2s' }} />
      </svg>
    </span>
  );
}

export function DiscSwitch({
  on, onChange, label, accent, disabled, hideState,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
  /** The accessible name: what this switch turns on. */
  label: string;
  /** The lit colour; the theme's accent by default. */
  accent?: string;
  disabled?: boolean;
  /** Drop the visible On/Off word where the row already says the state. */
  hideState?: boolean;
}) {
  const lit = accent || 'var(--accent)';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="mc-disc"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0,
        minWidth: 44, height: 44, padding: '0 4px', border: 'none', background: 'none', borderRadius: 9999,
        cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1,
      }}
    >
      <Lamp on={on} lit={lit} />
      {!hideState && (
        <span aria-hidden style={{
          fontFamily: 'var(--ui)', fontSize: 11, fontWeight: 600, minWidth: 16, textAlign: 'left',
          color: on ? 'var(--fg)' : 'var(--fg-dim)', transition: 'color 0.2s',
        }}>
          {on ? 'On' : 'Off'}
        </span>
      )}
    </button>
  );
}

/**
 * The stepped disc (owner, 2026-12-11): the same dial, more than two stops —
 * for tools that select among ordered states (Off/Draft/Final, Low/Med/High).
 * The lamp rides the arc from seven o'clock to twelve, resting at a tick per
 * stop, lit brighter as it climbs; the state is said in words beside it, like
 * On/Off. Click steps forward (wrapping); arrow keys step without wrapping.
 */
export function SteppedDisc<T extends string>({
  value, options, onChange, label, accent, disabled,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
  /** The accessible name: what this dial selects. */
  label: string;
  accent?: string;
  disabled?: boolean;
}) {
  const lit = accent || 'var(--accent)';
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const n = options.length;
  const size = DISC_SIZE;
  const c = size / 2;
  const ringR = c - 1.5;
  const trackR = c - 6;
  // Stops along the same arc the two-state lamp travels: 135° (seven
  // o'clock) to -90° (twelve), evenly spaced.
  const angleAt = (i: number) => (n <= 1 ? -90 : 135 - (225 * i) / (n - 1));
  const pointAt = (i: number) => {
    const rad = (angleAt(i) * Math.PI) / 180;
    return { x: c + trackR * Math.cos(rad), y: c + trackR * Math.sin(rad) };
  };
  const lamp = pointAt(idx);
  const arcStart = pointAt(0);
  const arcEnd = pointAt(n - 1);
  const step = (d: number, wrap: boolean) => {
    if (disabled || n === 0) return;
    const next = wrap ? (idx + d + n) % n : Math.min(n - 1, Math.max(0, idx + d));
    if (next !== idx) onChange(options[next].value);
  };
  return (
    <button
      type="button"
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={n - 1}
      aria-valuenow={idx}
      aria-valuetext={options[idx]?.label}
      disabled={disabled}
      onClick={() => step(1, true)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); step(1, false); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); step(-1, false); }
      }}
      className="mc-disc"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0,
        minWidth: 44, height: 44, padding: '0 4px', border: 'none', background: 'none', borderRadius: 9999,
        cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1,
      }}
    >
      <span
        aria-hidden
        data-state={options[idx]?.value}
        style={{
          position: 'relative', display: 'inline-block', flexShrink: 0, width: size, height: size,
          borderRadius: '50%', boxSizing: 'border-box',
          background: `color-mix(in srgb, ${lit} ${8 + (n > 1 ? (14 * idx) / (n - 1) : 14)}%, transparent)`,
          boxShadow: idx > 0 ? `0 0 ${6 + idx * 4}px color-mix(in srgb, ${lit} 40%, transparent)` : 'none',
          transition: 'background 0.2s, box-shadow 0.2s',
        }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
          <circle cx={c} cy={c} r={ringR} fill="none" strokeWidth={2}
            stroke={idx > 0 ? lit : 'rgba(var(--ink-rgb), 0.28)'} style={{ transition: 'stroke 0.2s' }} />
          <path d={`M ${arcStart.x} ${arcStart.y} A ${trackR} ${trackR} 0 1 0 ${arcEnd.x} ${arcEnd.y}`}
            fill="none" strokeWidth={2} strokeLinecap="round"
            stroke="rgba(var(--ink-rgb), 0.16)" />
          {options.map((o, i) => {
            const p = pointAt(i);
            const rad = (angleAt(i) * Math.PI) / 180;
            const inner = { x: c + (trackR - 3) * Math.cos(rad), y: c + (trackR - 3) * Math.sin(rad) };
            return (
              <line key={o.value} x1={inner.x} y1={inner.y} x2={p.x} y2={p.y}
                strokeWidth={2} strokeLinecap="round"
                stroke={i <= idx ? lit : 'rgba(var(--ink-rgb), 0.35)'} style={{ transition: 'stroke 0.2s' }} />
            );
          })}
          <circle cx={lamp.x} cy={lamp.y} r={3.5} fill={idx > 0 ? lit : 'var(--fg-dim)'}
            style={{ transition: 'cx 0.22s cubic-bezier(.3,.9,.3,1), cy 0.22s cubic-bezier(.3,.9,.3,1), fill 0.2s' }} />
        </svg>
      </span>
      <span aria-hidden style={{
        fontFamily: 'var(--ui)', fontSize: 11, fontWeight: 600, minWidth: 16, textAlign: 'left',
        color: idx > 0 ? 'var(--fg)' : 'var(--fg-dim)', transition: 'color 0.2s',
      }}>
        {options[idx]?.label}
      </span>
    </button>
  );
}
