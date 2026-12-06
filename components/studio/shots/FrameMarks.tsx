'use client';

import React, { useRef, useState } from 'react';
import { FRAME_H, FRAME_W, MAX_ARROWS, arrowFromDrag, arrowHead, type FrameArrow } from '@/lib/studio/storyboard-marks';
import d from './shots.module.css';

/**
 * Arrows over a storyboard frame. Read-only they just show; in drawing mode a drag draws an arrow and a click on one removes it.
 * The frame is 16:9 and the arrows live in a 1600 x 900 box, so they keep their shape at any card size.
 */
export function FrameMarks({ arrows, drawing, label, onChange, onFull }: {
  arrows: FrameArrow[];
  drawing: boolean;
  label: string;
  onChange: (next: FrameArrow[]) => void;
  /** Called when a drawing is refused because the shot already has the most arrows it can hold. */
  onFull: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [live, setLive] = useState<{ from: { x: number; y: number }; to: { x: number; y: number }; box: { width: number; height: number } } | null>(null);

  const point = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const preview = live ? arrowFromDrag(live.from, live.to, live.box) : null;

  if (!drawing && arrows.length === 0) return null;
  return (
    <svg
      ref={svg}
      className={drawing ? d.marksDrawing : d.marks}
      viewBox={`0 0 ${FRAME_W} ${FRAME_H}`}
      role="img"
      aria-label={arrows.length ? `${label}: ${arrows.length} arrow${arrows.length === 1 ? '' : 's'} on the frame` : `${label}: draw arrows on the frame`}
      onPointerDown={drawing ? (e) => { if (e.button !== 0) return; svg.current!.setPointerCapture(e.pointerId); const r = svg.current!.getBoundingClientRect(); const p = point(e); setLive({ from: p, to: p, box: { width: r.width, height: r.height } }); } : undefined}
      onPointerMove={drawing && live ? (e) => setLive({ ...live, to: point(e) }) : undefined}
      onPointerUp={drawing && live ? () => {
        const made = arrowFromDrag(live.from, live.to, live.box);
        setLive(null);
        if (!made) return;
        if (arrows.length >= MAX_ARROWS) { onFull(); return; }
        onChange([...arrows, made]);
      } : undefined}
      onPointerCancel={() => setLive(null)}
    >
      {[...arrows, ...(preview ? [preview] : [])].map((a, i) => {
        const isPreview = i >= arrows.length;
        return (
          <g
            key={i}
            className={isPreview ? d.arrowLive : d.arrow}
            onPointerDown={drawing && !isPreview ? (e) => e.stopPropagation() : undefined}
            onClick={drawing && !isPreview ? () => onChange(arrows.filter((_, j) => j !== i)) : undefined}
          >
            {drawing && !isPreview && <title>Click to remove this arrow</title>}
            <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} />
            <polyline points={arrowHead(a)} fill="none" />
          </g>
        );
      })}
    </svg>
  );
}
