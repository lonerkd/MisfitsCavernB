'use client';

// The canvas's two layers under the cards: frames (labelled regions that group cards and move them together) and the
// lines between linked things. Both are drawn from saved rows: a frame is a `mood_board_groups` row, a line is a link of
// the project whose two ends are on the board (lib/studio/canvas.ts). The lines are pictures only: the selected card's
// links are listed, with a way to remove each, under the board (BoardsPanel), so nothing here needs a pointer.

import React, { useLayoutEffect, useState } from 'react';
import { Input } from '@/components/ui/Input';
import { clampGroup, nestedFrames, type BoardLine, type GroupRow } from '@/lib/studio/canvas';
import b from './boards.module.css';

type Point = { x: number; y: number };

/** The lines, measured from the cards as they are drawn (a card's height depends on what it shows). */
export function BoardLines({ canvas, lines, layoutKey, focusId }: { canvas: React.RefObject<HTMLDivElement | null>; lines: readonly BoardLine[]; layoutKey: string; focusId: string | null }) {
  const [box, setBox] = useState<{ w: number; h: number; at: Record<string, Point> }>({ w: 0, h: 0, at: {} });
  // Measured on the next frame after every move, resize or new card (the key changes), and whenever the canvas resizes.
  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const measure = () => {
      const at: Record<string, Point> = {};
      el.querySelectorAll<HTMLElement>('[data-card-id]').forEach((c) => {
        at[c.dataset.cardId as string] = { x: c.offsetLeft + c.offsetWidth / 2, y: c.offsetTop + c.offsetHeight / 2 };
      });
      setBox({ w: el.clientWidth, h: el.clientHeight, at });
    };
    const raf = requestAnimationFrame(measure);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => measure());
    ro?.observe(el);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); };
  }, [canvas, layoutKey]);
  if (!lines.length || !box.w) return null;
  return (
    <svg className={b.lines} width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden>
      {lines.map((l) => {
        const a = box.at[l.from], z = box.at[l.to];
        if (!a || !z) return null;
        const on = focusId !== null && (l.from === focusId || l.to === focusId);
        // A gentle curve reads as a thread between two things, not a diagram.
        const mx = (a.x + z.x) / 2, my = (a.y + z.y) / 2 - Math.min(40, Math.abs(z.x - a.x) / 6);
        return <path key={`${l.linkId}:${l.from}:${l.to}`} d={`M${a.x},${a.y} Q${mx},${my} ${z.x},${z.y}`} className={on ? b.lineOn : b.line} strokeDasharray={l.kind === 'mentions' ? '4 4' : undefined} />;
      })}
    </svg>
  );
}

/** The frames. Dragging a frame's label moves it with its cards (`onPreview` shows the cards moving; `onMove` saves); the corner resizes it. */
export function BoardFrames({ canvas, groups, moving, canEdit, selectedId, onSelect, onPreview, onMove, onResize, onRename }: {
  canvas: React.RefObject<HTMLDivElement | null>;
  groups: readonly GroupRow[];
  /** The frame being dragged (from any frame's label): the frames inside it travel with it. */
  moving: { id: string; dx: number; dy: number } | null;
  canEdit: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onPreview: (drag: { id: string; dx: number; dy: number } | null) => void;
  onMove: (g: GroupRow, dx: number, dy: number) => void;
  onResize: (g: GroupRow, w: number, h: number) => void;
  onRename: (g: GroupRow, label: string) => void;
}) {
  const [live, setLive] = useState<{ id: string; x: number; y: number; w: number; h: number } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);

  const drag = (e: React.PointerEvent, g: GroupRow, mode: 'move' | 'size') => {
    e.stopPropagation();
    onSelect(g.id);
    if (!canEdit || e.button !== 0) return;
    const rect = canvas.current?.getBoundingClientRect();
    if (!rect) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY;
    let last = { ...g };
    let moved = false;
    const move = (ev: PointerEvent) => {
      const dx = ((ev.clientX - sx) / rect.width) * 100, dy = ((ev.clientY - sy) / rect.height) * 100;
      if (!moved && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 4) return;
      moved = true;
      last = { ...g, ...(mode === 'move' ? clampGroup({ ...g, x: g.x + dx, y: g.y + dy }) : clampGroup({ ...g, w: g.w + dx, h: g.h + dy })) };
      setLive({ id: g.id, x: last.x, y: last.y, w: last.w, h: last.h });
      if (mode === 'move') onPreview({ id: g.id, dx: last.x - g.x, dy: last.y - g.y });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setLive(null);
      onPreview(null);
      if (!moved) return;
      if (mode === 'move') onMove(g, last.x - g.x, last.y - g.y);
      else onResize(g, Math.round(last.w * 10) / 10, Math.round(last.h * 10) / 10);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const keys = (e: React.KeyboardEvent, g: GroupRow) => {
    if (e.target !== e.currentTarget || !canEdit) return;
    const step = e.shiftKey ? 5 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (d) { e.preventDefault(); onMove(g, d[0], d[1]); }
    else if (e.key === 'Enter') { e.preventDefault(); setRenaming(g.id); }
  };

  const riders = new Set(moving ? nestedFrames(groups.find((x) => x.id === moving.id) ?? ({ id: '', w: 0, h: 0, x: 0, y: 0 } as GroupRow), groups).map((f) => f.id) : []);
  return (
    <>
      {groups.map((g) => {
        const at = live?.id === g.id ? live : moving && riders.has(g.id) ? { ...g, x: g.x + moving.dx, y: g.y + moving.dy } : g;
        return (
          <div key={g.id} className={b.frame} data-frame-id={g.id} aria-selected={selectedId === g.id}
            style={{ left: `${at.x}%`, top: `${at.y}%`, width: `${at.w}%`, height: `${at.h}%` }}>
            {renaming === g.id ? (
              <Input size="sm" className={b.frameInput} aria-label="Frame name" autoFocus defaultValue={g.label} maxLength={80}
                onPointerDown={(e) => e.stopPropagation()}
                onBlur={(e) => { setRenaming(null); const v = e.target.value.trim(); if (v && v !== g.label) onRename(g, v); }}
                onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(null); }} />
            ) : (
              <div className={b.frameLabel} role="button" tabIndex={0}
                aria-label={`Frame: ${g.label}.${canEdit ? ' Drag or use the arrow keys to move it with its cards, Enter renames it.' : ''}`}
                onPointerDown={(e) => drag(e, g, 'move')} onKeyDown={(e) => keys(e, g)} onFocus={() => onSelect(g.id)}
                onDoubleClick={() => { if (canEdit) setRenaming(g.id); }}>{g.label}</div>
            )}
            {canEdit && <span className={b.frameSize} aria-hidden onPointerDown={(e) => drag(e, g, 'size')} />}
          </div>
        );
      })}
    </>
  );
}
