'use client';

import { DUR, EASE_EXPO } from '@/lib/ui/motion';

// The Map: the island's tool switcher (owner doctrine, 2026-12-11 — the
// island switches places like it switches projects; controls live in their
// workflows). A fixed spatial floorplan of the suite: pipeline columns,
// every tool in one canonical home cell that never moves. Opens with the
// previous place highlighted, so Caps+0 then Enter is the bounce back.
// Type dims non-matches in place; Shift+Enter (or Shift-click, long-press
// on a phone) opens the place beside, in split. See ISLAND-SWITCHING.md.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ADJACENT, MAP_COLUMNS, MAP_PLACES, mapPlace, placeCellHref, placeMatches, previousPlace, readMru, stageGlow, type MapPlace } from '@/lib/island/places';
import { DEFAULT_LAYOUT, layoutToSearch, splitHref } from '@/lib/split/pane';
import { addDuet, duetLabel, readDuets, readLoadout, removeDuet, stagePreset, togglePin, writeDuets, writeLoadout, type Duet } from '@/lib/island/loadouts';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import s from './tool-map.module.css';

interface Cell { place: MapPlace; col: number; row: number }
const CELLS: Cell[] = MAP_COLUMNS.flatMap((c, col) => c.places.map((place, row) => ({ place, col, row })));
const cellOf = (id: string | null): Cell | null => CELLS.find((c) => c.place.id === id) ?? null;

export function ToolMap({ current, projectId, compact, stage, onGo, onGoBeside, onClose }: {
  /** The place you are standing in (lit), or null off the map. */
  current: string | null;
  projectId: string | null;
  compact: boolean;
  /** Lifecycle stage id: its columns glow (Run D D7). */
  stage?: string | null;
  onGo: (href: string) => void;
  /** Where Shift+Enter / Shift-click / long-press sends the place. Defaults to opening split beside the current page; on /split itself it sends the place to the other pane. */
  onGoBeside?: (href: string) => void;
  onClose: () => void;
}) {
  const mru = useMemo(() => readMru(), []);
  const previous = previousPlace(mru, current);
  const [query, setQuery] = useState('');
  const [loadout, setLoadout] = useState<string[]>(() => readLoadout());
  const [duets, setDuets] = useState<Duet[]>(() => readDuets());
  const [focusId, setFocusId] = useState<string | null>(previous ?? current ?? 'script');
  const inputRef = useRef<HTMLInputElement>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { if (!compact) inputRef.current?.focus(); }, [compact]);
  useEffect(() => () => { if (pressTimer.current) clearTimeout(pressTimer.current); }, []);

  const adjacent = useMemo(() => new Set(current ? ADJACENT[current] ?? [] : []), [current]);
  // Stage glow (Run D D7): the caller may name the stage; otherwise the Map
  // reads the active project's signals itself when it opens. A failed read
  // just means no glow — switching never waits on it.
  const [readStage, setReadStage] = useState<string | null>(null);
  useEffect(() => {
    if (stage || !projectId) return;
    let alive = true;
    // Lazy: the signals/lifecycle chunk must not ride the island shell's first load.
    Promise.all([
      import('@/lib/supabase/progress'),
      import('@/lib/os/progress'),
      import('@/lib/os/lifecycle'),
      import('@/lib/writing/core'),
    ]).then(([{ fetchProjectSignals }, { computeProgress }, { lifecycleOf }, { localDay }]) =>
      fetchProjectSignals(projectId).then((signals) => {
        if (alive && signals) setReadStage(lifecycleOf(signals, computeProgress(signals), localDay())?.stage ?? null);
      }),
    ).catch(() => { /* no glow */ });
    return () => { alive = false; };
  }, [stage, projectId]);
  const glow = useMemo(() => stageGlow(stage ?? readStage), [stage, readStage]);
  const preset = useMemo(() => stagePreset(stage ?? readStage), [stage, readStage]);
  const recent = mru.filter((id) => id !== current).slice(0, 6);

  const go = (p: MapPlace, beside: boolean) => {
    const href = placeCellHref(p, projectId);
    onClose();
    if (!beside) onGo(href);
    else if (onGoBeside) onGoBeside(href);
    else onGo(splitHref(href));
  };

  const pinFocused = () => { if (focusId) setLoadout(writeLoadout(togglePin(loadout, focusId))); };
  const saveDuet = () => {
    if (current && focusId && current !== focusId) setDuets(writeDuets(addDuet(duets, current, focusId)));
  };
  const openDuet = (d: Duet) => {
    const a = mapPlace(d.a); const b = mapPlace(d.b);
    if (!a || !b) return;
    onClose();
    onGo(`/split${layoutToSearch({ ...DEFAULT_LAYOUT, a: placeCellHref(a, projectId), b: placeCellHref(b, projectId) })}`);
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
        data-stage-glow={glow.has(p.id) || undefined}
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
      transition={{ duration: DUR.base, ease: EASE_EXPO }}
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
      <div className={s.loadout} aria-label="Loadout — pinned places and saved duets">
        <span className={s.title}>Loadout</span>
        {loadout.map((id) => {
          const p = mapPlace(id)!;
          return (
            <span key={id} className={s.pinWrap}>
              <Button variant="ghost" size="sm" type="button" className={s.pinChip} data-pin={id} onClick={(e) => go(p, e.shiftKey)}>{p.label}</Button>
              <Button variant="ghost" size="sm" type="button" className={s.unpin} aria-label={`Unpin ${p.label}`} onClick={() => setLoadout(writeLoadout(togglePin(loadout, id)))}>×</Button>
            </span>
          );
        })}
        {duets.map((d) => (
          <span key={`${d.a}+${d.b}`} className={s.pinWrap}>
            <Button variant="ghost" size="sm" type="button" className={s.duetChip} data-duet={`${d.a}+${d.b}`} onClick={() => openDuet(d)}>{duetLabel(d)}</Button>
            <Button variant="ghost" size="sm" type="button" className={s.unpin} aria-label={`Remove duet ${duetLabel(d)}`} onClick={() => setDuets(writeDuets(removeDuet(duets, d.a, d.b)))}>×</Button>
          </span>
        ))}
        <Button variant="ghost" size="sm" type="button" className={s.pinAction} onClick={pinFocused} disabled={!focusId}>
          {focusId && loadout.includes(focusId) ? 'Unpin focused' : 'Pin focused'}
        </Button>
        {current && focusId && current !== focusId && (
          <Button variant="ghost" size="sm" type="button" className={s.pinAction} onClick={saveDuet}>Save duet</Button>
        )}
        {loadout.length === 0 && preset.length > 0 && (
          <Button variant="ghost" size="sm" type="button" className={s.pinAction} data-stage-preset onClick={() => setLoadout(writeLoadout(preset))}>
            Pin this stage&apos;s places
          </Button>
        )}
        {loadout.length === 0 && duets.length === 0 && <span className={s.loadoutHint}>Pin your hot set; save a pair as a duet.</span>}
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
          : (onGoBeside ? '←→↑↓ move · Enter focused pane · Shift+Enter other pane · Esc close' : '←→↑↓ move · Enter go · Shift+Enter beside · pin a hot set above · Esc close')}
      </div>
    </motion.div>
  );
}

export { MAP_PLACES };
