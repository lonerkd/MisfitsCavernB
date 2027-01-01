'use client';

// Two versions of a board side by side: each card a box where it sat, marked for what came, went or changed (BACKLOG 3.80 H).
import React from 'react';
import { boardSideBySide, type MapStatus } from '@/lib/review/boardMap';
import type { BoardData } from '@/lib/review/compare';
import s from '../studio.module.css';

const STROKE: Record<MapStatus, string> = { same: 'rgba(var(--ink-rgb), 0.25)', added: 'var(--ok)', removed: 'var(--danger)', changed: 'var(--accent)' };
const FILL: Record<MapStatus, string> = { same: 'rgba(var(--ink-rgb), 0.06)', added: 'rgba(var(--ink-rgb), 0.1)', removed: 'transparent', changed: 'rgba(var(--ink-rgb), 0.1)' };

export function BoardVersionMap({ before, after, fromNumber, toNumber }: { before: BoardData; after: BoardData; fromNumber: number; toNumber: number }) {
  const map = boardSideBySide(before, after);
  const panel = (title: string, boxes: typeof map.before) => (
    <figure style={{ margin: 0, flex: '1 1 140px', minWidth: 0 }}>
      <svg viewBox={`-1 -1 ${map.width + 2} ${map.height + 2}`} role="img" aria-label={`${title}: ${boxes.length} card${boxes.length === 1 ? '' : 's'}`} style={{ width: '100%', height: 'auto', display: 'block', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8 }}>
        {boxes.map((b) => (
          <rect key={b.id} x={b.x} y={b.y} width={b.w} height={b.h} rx={1} fill={FILL[b.status]} stroke={STROKE[b.status]} strokeWidth={b.status === 'same' ? 0.5 : 1} strokeDasharray={b.status === 'removed' ? '2 1.5' : undefined} data-status={b.status} />
        ))}
      </svg>
      <figcaption className={s.hint} style={{ marginTop: 4 }}>{title}</figcaption>
    </figure>
  );
  const { added, removed, changed } = map.counts;
  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {panel(`Version ${fromNumber}`, map.before)}
        {panel(`Version ${toNumber}`, map.after)}
      </div>
      <p className={s.hint} style={{ margin: '4px 0 0' }}>{added} added (green), {removed} taken off (red, dashed), {changed} changed (accent).</p>
    </div>
  );
}
