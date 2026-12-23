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
  // Seven o'clock off, twelve on. The lamp is drawn at twelve and its group
  // ROTATES about the centre (-135deg off, 0 on), so it rides the arc up
  // the left side and settles into the detent — transitioning cx/cy, as
  // before, cut the chord straight through the disc. (Design pass, Dec 12.)
  const lampAngle = on ? 0 : -135;
  const arcStart = { x: c + trackR * Math.cos((135 * Math.PI) / 180), y: c + trackR * Math.sin((135 * Math.PI) / 180) };
  const arcEnd = { x: c, y: c - trackR };
  return (
    <span
      aria-hidden
      data-state={on ? 'on' : 'off'}
      className="mc-disc-lamp"
      style={{
        position: 'relative', display: 'inline-block', flexShrink: 0, width: size, height: size,
        borderRadius: '50%', boxSizing: 'border-box',
        background: on ? `color-mix(in srgb, ${lit} 16%, transparent)` : 'rgba(var(--ink-rgb), 0.04)',
        boxShadow: on ? `0 0 ${small ? 8 : 14}px color-mix(in srgb, ${lit} 45%, transparent)` : 'none',
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
        <circle cx={c} cy={c} r={ringR} fill="none" strokeWidth={2}
          stroke={on ? lit : 'rgba(var(--ink-rgb), 0.28)'} style={{ transition: 'stroke var(--dur)' }} />
        {/* The track the lamp travels, and the tick at its destination. */}
        <path d={`M ${arcStart.x} ${arcStart.y} A ${trackR} ${trackR} 0 0 0 ${arcEnd.x} ${arcEnd.y}`}
          fill="none" strokeWidth={small ? 1.5 : 2} strokeLinecap="round"
          stroke="rgba(var(--ink-rgb), 0.16)" />
        {/* The lit fill follows the lamp along the same arc. */}
        <path d={`M ${arcStart.x} ${arcStart.y} A ${trackR} ${trackR} 0 0 0 ${arcEnd.x} ${arcEnd.y}`}
          fill="none" strokeWidth={small ? 1.5 : 2} strokeLinecap="round" pathLength={100}
          stroke={`color-mix(in srgb, ${lit} 55%, transparent)`}
          strokeDasharray={100} strokeDashoffset={on ? 0 : 100}
          style={{ transition: 'stroke-dashoffset var(--dur) var(--ease-disc)' }} />
        <line x1={c} y1={small ? 2.5 : 3.5} x2={c} y2={small ? 5 : 7} strokeWidth={small ? 1.5 : 2} strokeLinecap="round"
          stroke={on ? lit : 'rgba(var(--ink-rgb), 0.35)'}
          style={{ transition: `stroke 0.2s ${on ? '0.16s' : '0s'}` }} />
        <g style={{
          transform: `rotate(${lampAngle}deg)`, transformOrigin: `${c}px ${c}px`,
          transition: 'transform var(--dur) var(--ease-spring)',
        }}>
          <circle cx={c} cy={c - trackR} r={dot / 2} fill={on ? lit : 'var(--fg-dim)'}
            style={{ transition: 'r var(--dur) var(--ease-disc), fill var(--dur)' }} />
        </g>
      </svg>
    </span>
  );
}

export function DiscSwitch({
  on, onChange, label, accent, disabled, hideState, compact, text, title, describedBy,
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
  /** Row scale (Run B disc sweep): the 18 px lamp in a 32 px target, for dense
      tool rows where a checkbox sat — a checklist line, a budget fringe, a
      membership set. Standalone toggles keep the full 44 px disc. */
  compact?: boolean;
  /** Visible words inside the target, so the whole row is the switch (the
      whole-card rule at row scale). The accessible name stays `label`. */
  text?: React.ReactNode;
  title?: string;
  describedBy?: string;
}) {
  const lit = accent || 'var(--accent)';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-describedby={describedBy}
      title={title}
      disabled={disabled}
      data-mc-disc="switch"
      onClick={() => onChange(!on)}
      onKeyDown={(e) => {
        // The disc layer: a focused disc takes ←/→ (off/on), 1/2 (off/on);
        // Enter/Space flip it natively as a button.
        if (disabled) return;
        if (e.key === 'ArrowLeft' || e.key === '1') { e.preventDefault(); if (on) onChange(false); }
        if (e.key === 'ArrowRight' || e.key === '2') { e.preventDefault(); if (!on) onChange(true); }
      }}
      className="mc-disc"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: compact ? 6 : 8, flexShrink: 0,
        minWidth: compact ? 32 : 44, minHeight: compact ? 32 : 44, padding: '0 4px', border: 'none', background: 'none', borderRadius: 9999,
        cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1,
        fontFamily: 'var(--ui)', fontSize: 12, color: 'inherit', textAlign: 'left',
      }}
    >
      <Lamp on={on} lit={lit} small={compact} />
      {text != null && <span aria-hidden>{text}</span>}
      {!hideState && (
        <span aria-hidden style={{
          fontFamily: 'var(--ui)', fontSize: 11, fontWeight: 600, minWidth: 16, textAlign: 'left',
          color: on ? 'var(--fg)' : 'var(--fg-dim)', transition: 'color var(--dur)',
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
  value, options, onChange, label, accent, disabled, compact,
}: {
  value: T;
  /** Ordered stops. A stop may be disabled (a gated state — finishing-path
      "done" before its gate opens): stepping skips it, never lands on it. */
  options: readonly { value: T; label: string; disabled?: boolean }[];
  onChange: (next: T) => void;
  /** The accessible name: what this dial selects. */
  label: string;
  accent?: string;
  disabled?: boolean;
  /** Row scale: the 18 px dial in a 32 px target, for dense tool rows. */
  compact?: boolean;
}) {
  const lit = accent || 'var(--accent)';
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const n = options.length;
  const size = compact ? 18 : DISC_SIZE;
  const c = size / 2;
  const ringR = c - 1.5;
  const trackR = c - (compact ? 4.5 : 6);
  // Stops along the same arc the two-state lamp travels: 135° (seven
  // o'clock) up the left side to 270° (twelve) — a 135° climb, evenly
  // spaced. (135 down to -90 was the 225° long way round, through the
  // bottom and the right: the dial swept against the switch beside it.)
  const angleAt = (i: number) => (n <= 1 ? 270 : 135 + (135 * i) / (n - 1));
  const pointAt = (i: number) => {
    const rad = (angleAt(i) * Math.PI) / 180;
    return { x: c + trackR * Math.cos(rad), y: c + trackR * Math.sin(rad) };
  };
  // Lamp drawn at twelve, group rotates to the stop (arc-true, as Lamp).
  const lampAngle = angleAt(idx) - 270; // drawn at twelve, like Lamp: -135 at the first stop, 0 at the last
  const arcStart = pointAt(0);
  const arcEnd = pointAt(n - 1);
  const step = (d: number, wrap: boolean) => {
    if (disabled || n === 0) return;
    // Walk in the step's direction, skipping disabled stops; without wrap
    // the dial rests at the last reachable stop.
    let next = idx;
    for (let hops = 0; hops < n; hops++) {
      const cand = wrap ? (next + d + n) % n : next + d;
      if (cand < 0 || cand >= n) return;
      next = cand;
      if (!options[next].disabled) break;
      if (next === idx) return;
    }
    if (next !== idx && !options[next].disabled) onChange(options[next].value);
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
      data-mc-disc="stepped"
      onClick={() => step(1, true)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); step(1, false); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); step(-1, false); }
        // The disc layer: 1–9 pick a stop by number (a disabled stop refuses).
        const digit = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1;
        if (digit >= 0 && digit < n && !options[digit].disabled && digit !== idx) { e.preventDefault(); onChange(options[digit].value); }
        if (e.key === 'Home') { e.preventDefault(); const first = options.findIndex((o) => !o.disabled); if (first >= 0 && first !== idx) onChange(options[first].value); }
        if (e.key === 'End') { e.preventDefault(); for (let i = n - 1; i >= 0; i--) if (!options[i].disabled) { if (i !== idx) onChange(options[i].value); break; } }
      }}
      className="mc-disc"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: compact ? 6 : 8, flexShrink: 0,
        minWidth: compact ? 32 : 44, minHeight: compact ? 32 : 44, padding: '0 4px', border: 'none', background: 'none', borderRadius: 9999,
        cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1,
      }}
    >
      <span
        aria-hidden
        data-state={options[idx]?.value}
        className="mc-disc-lamp"
        style={{
          position: 'relative', display: 'inline-block', flexShrink: 0, width: size, height: size,
          borderRadius: '50%', boxSizing: 'border-box',
          background: `color-mix(in srgb, ${lit} ${8 + (n > 1 ? (14 * idx) / (n - 1) : 14)}%, transparent)`,
          boxShadow: idx > 0 ? `0 0 ${(compact ? 4 : 6) + idx * 4}px color-mix(in srgb, ${lit} 40%, transparent)` : 'none',
        }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
          <circle cx={c} cy={c} r={ringR} fill="none" strokeWidth={2}
            stroke={idx > 0 ? lit : 'rgba(var(--ink-rgb), 0.28)'} style={{ transition: 'stroke var(--dur)' }} />
          <path d={`M ${arcStart.x} ${arcStart.y} A ${trackR} ${trackR} 0 0 0 ${arcEnd.x} ${arcEnd.y}`}
            fill="none" strokeWidth={2} strokeLinecap="round"
            stroke="rgba(var(--ink-rgb), 0.16)" />
          {/* The lit fill climbs to the stop the lamp rests at, as Lamp's does. */}
          <path d={`M ${arcStart.x} ${arcStart.y} A ${trackR} ${trackR} 0 0 0 ${arcEnd.x} ${arcEnd.y}`}
            fill="none" strokeWidth={2} strokeLinecap="round" pathLength={100}
            stroke={`color-mix(in srgb, ${lit} 55%, transparent)`}
            strokeDasharray={100} strokeDashoffset={n > 1 ? 100 - (100 * idx) / (n - 1) : 0}
            style={{ transition: 'stroke-dashoffset var(--dur) var(--ease-disc)' }} />
          {options.map((o, i) => {
            const p = pointAt(i);
            const rad = (angleAt(i) * Math.PI) / 180;
            const inner = { x: c + (trackR - 3) * Math.cos(rad), y: c + (trackR - 3) * Math.sin(rad) };
            return (
              <line key={o.value} x1={inner.x} y1={inner.y} x2={p.x} y2={p.y}
                strokeWidth={2} strokeLinecap="round"
                stroke={i <= idx ? lit : 'rgba(var(--ink-rgb), 0.35)'}
                style={{ transition: `stroke 0.2s ${i <= idx ? `${i * 40}ms` : '0ms'}` }} />
            );
          })}
          <g style={{
            transform: `rotate(${lampAngle}deg)`, transformOrigin: `${c}px ${c}px`,
            transition: 'transform var(--dur) var(--ease-spring)',
          }}>
            <circle cx={c} cy={c - trackR} r={compact ? 2.5 : 3.5} fill={idx > 0 ? lit : 'var(--fg-dim)'}
              style={{ transition: 'fill var(--dur)' }} />
          </g>
        </svg>
      </span>
      <span aria-hidden style={{
        fontFamily: 'var(--ui)', fontSize: 11, fontWeight: 600, minWidth: 16, textAlign: 'left',
        color: idx > 0 ? 'var(--fg)' : 'var(--fg-dim)', transition: 'color var(--dur)',
      }}>
        {options[idx]?.label}
      </span>
    </button>
  );
}
