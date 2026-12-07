'use client';

import { Search, X } from 'lucide-react';
import type { CSSProperties } from 'react';

/**
 * The suite's search box: a labelled type="search" input with the magnifier inside, a clear button once there is
 * something to clear, and Escape to clear it. One look for the Jobs board, Crew and Projects (it replaces three
 * hand-rolled copies). `style` goes on the wrapper, for width and flex.
 */
export function SearchField({ value, onChange, label, placeholder, style }: {
  value: string; onChange: (v: string) => void; label: string; placeholder?: string; style?: CSSProperties;
}) {
  return (
    <div style={{ position: 'relative', flex: '1 1 260px', minWidth: 200, ...style }}>
      <Search size={14} aria-hidden style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--fg-muted)', pointerEvents: 'none' }} />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder ?? `${label}…`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange(''); } }}
        style={{
          width: '100%', minHeight: 40, padding: `9px ${value ? 36 : 12}px 9px 34px`, borderRadius: 8, boxSizing: 'border-box',
          border: '1px solid rgba(var(--ink-rgb), 0.1)', background: 'rgba(var(--ink-rgb), 0.03)', color: 'var(--fg)',
          fontFamily: 'var(--mono)', fontSize: 12, appearance: 'none', WebkitAppearance: 'none',
        }}
      />
      {value && (
        <button
          type="button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onChange('')}
          style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', width: 32, height: 32, display: 'grid', placeItems: 'center', background: 'transparent', border: 'none', borderRadius: 4, color: 'var(--fg-muted)', cursor: 'pointer' }}
        >
          <X size={14} aria-hidden />
        </button>
      )}
    </div>
  );
}
