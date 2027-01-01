// The Studio's side rail can be closed, dragged wider or narrower, and shrunk to icons.
// The choice is a device-level layout preference (localStorage), like the long-list density.

export const RAIL_DEFAULT = 208;
export const RAIL_ICONS = 56;
export const RAIL_MAX = 360;
/** Dragged narrower than this, the rail snaps to icons only. */
export const RAIL_SNAP_ICONS = 120;
/** Stored as 0 when the rail is closed. */
export const RAIL_CLOSED = 0;

const KEY = 'mc_studio_rail_width';

export type RailMode = 'closed' | 'icons' | 'full';

/** Any number becomes a legal width: 0 (closed), the icon strip, or 120–360 px of full rail. */
export function clampRail(px: number): number {
  if (!Number.isFinite(px) || px <= 0) return RAIL_CLOSED;
  if (px < RAIL_SNAP_ICONS) return RAIL_ICONS;
  return Math.min(RAIL_MAX, Math.round(px));
}

export function railMode(px: number): RailMode {
  return px <= 0 ? 'closed' : px < RAIL_SNAP_ICONS ? 'icons' : 'full';
}

export function readRail(): number {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw === null ? RAIL_DEFAULT : clampRail(Number(raw));
  } catch { return RAIL_DEFAULT; }
}

export function writeRail(px: number): void {
  try { window.localStorage.setItem(KEY, String(clampRail(px))); } catch { /* a device that cannot store keeps the default next time */ }
}
