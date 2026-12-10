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
