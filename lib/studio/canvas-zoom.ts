// The canvas can be zoomed and panned (BACKLOG 3.80 D). A board's cards and frames are saved as percentages of the board,
// so zooming only changes how wide the board is drawn inside its scrolling window: nothing saved moves. The level is a
// device-level view preference (localStorage), not part of the board.

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 0.5;

const KEY = 'mc_board_zoom';

/** Any number becomes a legal level: 1 (the whole board fits) to 3, in steps of a half. */
export function clampZoom(z: number): number {
  if (!Number.isFinite(z)) return ZOOM_MIN;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z / ZOOM_STEP) * ZOOM_STEP));
}

export const zoomIn = (z: number): number => clampZoom(z + ZOOM_STEP);
export const zoomOut = (z: number): number => clampZoom(z - ZOOM_STEP);
export const zoomLabel = (z: number): string => `${Math.round(z * 100)}%`;

/** The scroll offset that keeps the same point of the board under the centre of the window after a zoom. */
export function scrollAfterZoom(scroll: number, view: number, before: number, after: number): number {
  if (before <= 0) return 0;
  const centre = (scroll + view / 2) / before;
  return Math.max(0, centre * after - view / 2);
}

export function readZoom(): number {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw === null ? ZOOM_MIN : clampZoom(Number(raw));
  } catch { return ZOOM_MIN; }
}

export function saveZoom(z: number): void {
  try { window.localStorage.setItem(KEY, String(clampZoom(z))); } catch { /* a device preference: losing it costs nothing */ }
}
