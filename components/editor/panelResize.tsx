'use client';

import React, { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useDeviceValue, writeDeviceValue } from '@/lib/hooks/useDeviceValue';

// Resizable editor rails (owner, Dec 12 2026): one mechanism, both sides,
// after the Split page's divider. Width is device furniture, so it persists
// in localStorage; the pair of rails may never squeeze the script column
// below its floor, whatever was stored on a wider screen.

export type RailSide = 'left' | 'right';
export const RAIL = {
  left: { def: 300, min: 232, max: 560, key: 'mc_editor_left_panel_w', openKey: 'mc_editor_left_panel_open', label: 'Resize scenes panel' },
  right: { def: 320, min: 248, max: 720, key: 'mc_editor_right_panel_w', openKey: 'mc_editor_right_panel_open', label: 'Resize tools panel' },
} as const;
/** The script column's floor: left + right ≤ viewport − this. */
export const SCRIPT_FLOOR = 480;

export function clampRailWidth(side: RailSide, desired: number, viewportW: number, otherW: number): number {
  const { min, max } = RAIL[side];
  const vwCap = side === 'right' ? Math.floor(viewportW * 0.55) : Math.floor(viewportW * 0.45);
  const pairCap = viewportW - SCRIPT_FLOOR - otherW;
  const cap = Math.max(min, Math.min(max, vwCap || max, pairCap));
  return Math.round(Math.min(cap, Math.max(min, desired)));
}

/** Both rails at once: the stored widths, each clamped against the other and the viewport. */
export function clampRailPair(left: number, right: number, viewportW: number, leftOpen = true, rightOpen = true) {
  const l = leftOpen ? clampRailWidth('left', left, viewportW, rightOpen ? right : 0) : left;
  const r = rightOpen ? clampRailWidth('right', right, viewportW, leftOpen ? l : 0) : right;
  return { left: l, right: r };
}

function subscribeResize(onChange: () => void) {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

/** A rail's stored width + open state, and the effective (pair-clamped) width for this viewport. */
export function useEditorRails() {
  const leftW = useDeviceValue(RAIL.left.key);
  const rightW = useDeviceValue(RAIL.right.key);
  const leftOpen = useDeviceValue(RAIL.left.openKey);
  const rightOpen = useDeviceValue(RAIL.right.openKey);
  const vw = useSyncExternalStore(subscribeResize, () => window.innerWidth, () => 1440);
  const stored = {
    left: Number(leftW) > 0 ? Number(leftW) : RAIL.left.def,
    right: Number(rightW) > 0 ? Number(rightW) : RAIL.right.def,
  };
  const open = { left: leftOpen !== '0', right: rightOpen !== '0' };
  const effective = clampRailPair(stored.left, stored.right, vw, open.left, open.right);
  const setWidth = useCallback((side: RailSide, w: number) => {
    writeDeviceValue(RAIL[side].key, String(Math.round(w)));
  }, []);
  const setOpen = useCallback((side: RailSide, v: boolean) => {
    writeDeviceValue(RAIL[side].openKey, v ? '1' : '0');
  }, []);
  return { widths: effective, stored, open, setWidth, setOpen, vw };
}

/**
 * The drag edge. Pointer capture; width commits through onWidth (the page
 * keeps it in state, so the rail follows the hand); keyboard ←/→ ±16,
 * Shift ±64, Home/End min/max, double-click resets to the default.
 */
export function PanelResizeHandle({ side, width, otherWidth, viewportW, onWidth }: {
  side: RailSide;
  width: number;
  otherWidth: number;
  viewportW: number;
  onWidth: (w: number) => void;
}) {
  const drag = useRef<{ startX: number; startW: number } | null>(null);
  // A drag that ends by the rail unmounting (a route change mid-drag) must
  // not leave the whole page wearing the resize cursor with text unselectable.
  useEffect(() => () => { document.body.style.cursor = ''; document.body.style.userSelect = ''; }, []);
  const clamp = (w: number) => clampRailWidth(side, w, viewportW, otherWidth);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={RAIL[side].label}
      aria-valuemin={RAIL[side].min}
      aria-valuemax={clamp(Number.MAX_SAFE_INTEGER)}
      aria-valuenow={Math.round(width)}
      aria-valuetext={`${Math.round(width)} pixels`}
      tabIndex={0}
      data-rail-handle={side}
      onDoubleClick={() => onWidth(clamp(RAIL[side].def))}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 64 : 16;
        // The right rail widens leftwards; the left rail widens rightwards.
        const widen = side === 'right' ? 'ArrowLeft' : 'ArrowRight';
        const narrow = side === 'right' ? 'ArrowRight' : 'ArrowLeft';
        if (e.key === widen) { e.preventDefault(); onWidth(clamp(width + step)); }
        else if (e.key === narrow) { e.preventDefault(); onWidth(clamp(width - step)); }
        else if (e.key === 'Home') { e.preventDefault(); onWidth(clamp(RAIL[side].min)); }
        else if (e.key === 'End') { e.preventDefault(); onWidth(clamp(Number.MAX_SAFE_INTEGER)); }
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return; // a right-press is the context menu's, not a drag
        drag.current = { startX: e.clientX, startW: width };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const dx = e.clientX - drag.current.startX;
        onWidth(clamp(drag.current.startW + (side === 'left' ? dx : -dx)));
      }}
      onPointerUp={() => { drag.current = null; document.body.style.cursor = ''; document.body.style.userSelect = ''; }}
      onPointerCancel={() => { drag.current = null; document.body.style.cursor = ''; document.body.style.userSelect = ''; }}
      style={{
        position: 'absolute', top: 0, bottom: 0, width: 12, zIndex: 5,
        [side === 'left' ? 'right' : 'left']: -6,
        cursor: 'col-resize', touchAction: 'none',
        display: 'flex', justifyContent: 'center',
      } as React.CSSProperties}
    >
      <span aria-hidden style={{ width: 3, alignSelf: 'stretch', background: 'transparent', borderRadius: 4 }} />
    </div>
  );
}
