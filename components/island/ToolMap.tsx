'use client';

// The Map: the island's tool switcher (owner doctrine, 2026-12-11 — the
// island switches places like it switches projects; controls live in their
// workflows). A fixed spatial floorplan of the suite: pipeline columns,
// every tool in one canonical home cell that never moves. Opens with the
// previous place highlighted, so Caps+W then Enter is the bounce back.
// Type dims non-matches in place; Shift+Enter (or Shift-click, long-press
// on a phone) opens the place beside, in split. See ISLAND-SWITCHING.md.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ADJACENT, MAP_COLUMNS, MAP_PLACES, mapPlace, placeCellHref, placeMatches, previousPlace, readMru, type MapPlace } from '@/lib/island/places';
import { splitHref } from '@/lib/split/pane';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import s from './tool-map.module.css';

interface Cell { place: MapPlace; col: number; row: number }
const CELLS: Cell[] = MAP_COLUMNS.flatMap((c, col) => c.places.map((place, row) => ({ place, col, row })));
const cellOf = (id: string | null): Cell | null => CELLS.find((c) => c.place.id === id) ?? null;

export function ToolMap({ current, projectId, compact, onGo, onGoBeside, onClose }: {
  /** The place you are standing in (lit), or null off the map. */
  current: string | null;
  projectId: string | null;
  compact: boolean;
  onGo: (href: string) => void;
  /** Where Shift+Enter / Shift-click / long-press sends the place. Defaults to opening split beside the current page; on /split itself it sends the place to the other pane. */
  onGoBeside?: (href: string) => void;
  onClose: () => void;
}) {
  const mru = useMemo(() => readMru(), []);
  const previous = previousPlace(mru, current);
  const [query, setQuery] = useState('');
  const [focusId, setFocusId] = useState<string | null>(previous ?? current ?? 'script');
  const inputRef = useRef<HTMLInputElement>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { if (!compact) inputRef.current?.focus(); }, [compact]);
  useEffect(() => () => { if (pressTimer.current) clearTimeout(pressTimer.current); }, []);

  const adjacent = useMemo(() => new Set(current ? ADJACENT[current] ?? [] : []), [current]);
  const recent = mru.filter((id) => id !== current).slice(0, 6);

  const go = (p: MapPlace, beside: boolean) => {
    const href = placeCellHref(p, projectId);
    onClose();
    if (!beside) onGo(href);
    else if (onGoBeside) onGoBeside(href);
    else onGo(splitHref(href));
  };

  const move = (dc: number, dr: number) => {
    const from = cellOf(focusId) ?? CELLS[0];
    const col = Math.min(MAP_COLUMNS.length - 1, Math.max(0, from.col + dc));
    const rows = MAP_COLUMNS[col].places.length;
    const row = Math.min(rows - 1, Math.max(0, from.row + dr));
    setFocusId(MAP_COLUMNS[col].places[row].id);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
    if (e.key === 'Enter') {
      const p = focusId ? mapPlace(focusId) : null;
      if (p) { e.preventDefault(); go(p, e.shiftKey); }
      return;
    }
    const dirs: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
      h: [-1, 0], l: [1, 0], k: [0, -1], j: [0, 1],
    };
    // HJKL only steer while the filter is empty; otherwise they are letters.
    const d = dirs[e.key] && (e.key.startsWith('Arrow') || !query) ? dirs[e.key] : undefined;
    if (d) { e.preventDefault(); move(d[0], d[1]); }
  };

  const cell = (p: MapPlace) => {
    const lit = p.id === current;
    const focused = p.id === focusId;
    const dim = !placeMatches(p, query);
    return (
      <Button
        key={p.id}
        variant="ghost"
        size="sm"
        type="button"
        role="option"
        aria-selected={focused}
        aria-current={lit ? 'page' : undefined}
        data-place={p.id}
        data-lit={lit || undefined}
        data-adjacent={adjacent.has(p.id) || undefined}
        data-dim={dim || undefined}
        className={s.cell}
        onMouseEnter={() => setFocusId(p.id)}
        onClick={(e) => go(p, e.shiftKey)}
        onPointerDown={() => {
          if (!compact) return;
          pressTimer.current = setTimeout(() => go(p, true), 550);
        }}
        onPointerUp={() => { if (pressTimer.current) clearTimeout(pressTimer.current); }}
        onPointerLeave={() => { if (pressTimer.current) clearTimeout(pressTimer.current); }}
      >
        {p.label}
        {p.id === previous && <span className={s.prev} aria-label="previous place">↩</span>}
      </Button>
    );
  };

  return (
    <motion.div
      role="dialog"
      aria-label="Tool map — switch place"
      data-tool-map
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.98 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={s.map}
      data-compact={compact || undefined}
      onKeyDown={onKey}
    >
      <div className={s.head}>
        <span className={s.title}>Go to</span>
        <Input
          ref={inputRef}
          size="sm"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type to dim…"
          aria-label="Filter places"
          className={s.filter}
        />
        {recent.length > 0 && (
          <span className={s.recent} aria-label="Recent places">
            {recent.map((id) => {
              const p = mapPlace(id)!;
              return (
                <Button key={id} variant="ghost" size="sm" type="button" className={s.recentChip} data-recent={id} onClick={(e) => go(p, e.shiftKey)}>
                  {p.label}
                </Button>
              );
            })}
          </span>
        )}
      </div>
      <div className={s.columns} role="listbox" aria-label="Places">
        {MAP_COLUMNS.map((col) => (
          <div key={col.id} className={s.column}>
            <div className={s.colLabel}>{col.label}</div>
            {col.places.map(cell)}
          </div>
        ))}
      </div>
      <div className={s.foot}>
        {compact
          ? (onGoBeside ? 'Tap goes in the focused pane · long-press in the other' : 'Tap to go · long-press opens beside')
          : (onGoBeside ? '←→↑↓ move · Enter focused pane · Shift+Enter other pane · Esc close' : '←→↑↓ move · Enter go · Shift+Enter beside · Esc close')}
      </div>
    </motion.div>
  );
}

export { MAP_PLACES };
