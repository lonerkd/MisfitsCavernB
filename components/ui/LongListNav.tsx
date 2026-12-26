'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { FilterBar, type FilterGroup } from './FilterBar';
import { SteppedDisc } from './DiscSwitch';
import {
  readLongListChoice,
  stepLongListIndex,
  writeLongListChoice,
  type LongListDensity,
} from '@/lib/ui/long-list';
import n from './longListNav.module.css';

/**
 * A device-level choice (density, grouping) that survives reloads on this
 * device only — localStorage, per the rules for device-level things. Read
 * through useSyncExternalStore so server and first client render agree on
 * the fallback, then the stored choice lands; writes notify every mounted
 * reader of the same key (density is shared across tools, and a split can
 * mount two at once).
 */
const choiceListeners = new Set<() => void>();
function subscribeChoice(listener: () => void): () => void {
  choiceListeners.add(listener);
  return () => { choiceListeners.delete(listener); };
}

export function useLongListChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): [T, (next: T) => void] {
  const value = useSyncExternalStore(
    subscribeChoice,
    () => readLongListChoice(key, allowed, fallback),
    () => fallback,
  );
  const set = (next: T) => {
    writeLongListChoice(key, next);
    choiceListeners.forEach((listener) => listener());
  };
  return [value, set];
}

/**
 * Keyboard traversal for a long list, attached to the list's container:
 * j/k and the arrows move between rows (marked `data-longlist-row`),
 * PageUp/PageDown move ten, Home/End go to the ends. Enter stays the row's
 * own button press (expand / attend), so it is not intercepted. Typing in a
 * field inside the list is never hijacked.
 */
export function longListKeyDown(e: React.KeyboardEvent<HTMLElement>): void {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const target = e.target as HTMLElement;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable) return;
  const delta =
    e.key === 'j' || e.key === 'ArrowDown' ? 1
    : e.key === 'k' || e.key === 'ArrowUp' ? -1
    : e.key === 'PageDown' ? 10
    : e.key === 'PageUp' ? -10
    : e.key === 'Home' ? Number.NEGATIVE_INFINITY
    : e.key === 'End' ? Number.POSITIVE_INFINITY
    : 0;
  if (delta === 0) return;
  const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-longlist-row]'));
  if (rows.length === 0) return;
  const current = rows.findIndex((row) => row === document.activeElement || row.contains(document.activeElement));
  const next = !Number.isFinite(delta)
    ? (delta > 0 ? rows.length - 1 : 0)
    : stepLongListIndex(current, delta, rows.length);
  e.preventDefault();
  rows[next]?.focus({ preventScroll: true });
  rows[next]?.scrollIntoView({ block: 'nearest' });
}

/**
 * The long-list bar (Run C, 3.69 scale): jump-to-scene, the surface's own
 * filter/grouping groups in the one FilterBar language, and density on the
 * stepped disc (comfortable → compact is an ordered state). It sticks under
 * the top chrome while the list scrolls; "/" focuses the jump box from
 * anywhere on the surface (the Boards precedent — the island's search is
 * Caps+~, so "/" is free), and Enter jumps: the surface scrolls, expands
 * and focuses the row, or says plainly that nothing matched.
 */
export function LongListNav({ label, groups, jumpLabel, jumpPlaceholder, onJump, density, onDensity, className = '', missLabel = 'No scene matches' }: {
  label: string;
  groups?: readonly FilterGroup<string>[];
  jumpLabel: string;
  jumpPlaceholder: string;
  /** Land the query; false means nothing matched and the bar says so. */
  onJump: (query: string) => boolean;
  density: LongListDensity;
  onDensity: (next: LongListDensity) => void;
  className?: string;
  /** What the bar says when a jump matches nothing (default fits scenes). */
  missLabel?: string;
}) {
  const [query, setQuery] = useState('');
  const [missed, setMissed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const jump = () => {
    if (!query.trim()) return;
    setMissed(!onJump(query));
  };

  return (
    <div className={`${n.bar} ${className}`.trim()} role="group" aria-label={label}>
      <span className={n.jump}>
        <input
          ref={inputRef}
          type="search"
          className={n.jumpInput}
          aria-label={jumpLabel}
          placeholder={jumpPlaceholder}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setMissed(false); }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); jump(); }
            if (e.key === 'Escape' && query) { e.preventDefault(); setQuery(''); setMissed(false); }
          }}
        />
        {missed && <span className={n.jumpMiss} role="status">{missLabel}</span>}
      </span>
      {groups && groups.length > 0 && <FilterBar label={label} groups={groups} />}
      <span className={n.hint} aria-hidden>/ jump · j/k move</span>
      <span className={n.density}>
        <span className={n.densityName} aria-hidden>Density</span>
        <SteppedDisc
          compact
          label="Density"
          value={density}
          onChange={onDensity}
          options={[
            { value: 'comfortable', label: 'Comfortable' },
            { value: 'compact', label: 'Compact' },
          ]}
        />
      </span>
    </div>
  );
}
