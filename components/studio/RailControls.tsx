'use client';

import React, { useRef, useState, useSyncExternalStore } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { RAIL_DEFAULT, RAIL_ICONS, RAIL_MAX, clampRail, readRail, writeRail } from '@/lib/ui/rail-width';
import { IconButton } from '@/components/ui/IconButton';
import page from '@/app/(suite)/studio/studio-page.module.css';

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** The rail's width on this device: 0 closed, 56 icons, 120–360 full. Server and first paint use the default. */
export function useRailWidth(): [number, (px: number) => void] {
  const px = useSyncExternalStore(subscribe, readRail, () => RAIL_DEFAULT);
  const set = (next: number) => { writeRail(next); listeners.forEach((fn) => fn()); };
  return [px, set];
}

/** The drag handle on the rail's right edge (also keyboard: arrows resize, Home/End go to icons and full width). */
export function RailHandle({ width, onWidth, onLive }: { width: number; onWidth: (px: number) => void; /** The width while dragging (null when not), so the layout follows the pointer. */ onLive: (px: number | null) => void }) {
  const [live, setLiveState] = useState<number | null>(null);
  const setLive = (px: number | null) => { setLiveState(px); onLive(px); };
  const start = useRef<{ x: number; w: number } | null>(null);
  return (
    <div
      className={page.railHandle}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the sidebar"
      aria-valuemin={RAIL_ICONS}
      aria-valuemax={RAIL_MAX}
      aria-valuenow={live ?? width}
      tabIndex={0}
      data-dragging={live !== null || undefined}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start.current = { x: e.clientX, w: width }; setLive(width); }}
      onPointerMove={(e) => { if (start.current) setLive(Math.max(RAIL_ICONS, Math.min(RAIL_MAX, start.current.w + e.clientX - start.current.x))); }}
      onPointerUp={() => { if (live !== null) onWidth(clampRail(live)); start.current = null; setLive(null); }}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowRight' ? 16 : e.key === 'ArrowLeft' ? -16 : 0;
        if (step) { e.preventDefault(); onWidth(width < 120 && step > 0 ? 120 : clampRail(width + step)); }
        if (e.key === 'Home') { e.preventDefault(); onWidth(RAIL_ICONS); }
        if (e.key === 'End') { e.preventDefault(); onWidth(RAIL_DEFAULT); }
      }}
    />
  );
}

/** Close or reopen the sidebar. */
export function RailToggle({ closed, onToggle }: { closed: boolean; onToggle: () => void }) {
  const label = closed ? 'Open the sidebar' : 'Close the sidebar';
  return (
    <IconButton label={label} size="sm" className={page.railToggle} onClick={onToggle} data-closed={closed || undefined}>
      {closed ? <PanelLeftOpen /> : <PanelLeftClose />}
    </IconButton>
  );
}
