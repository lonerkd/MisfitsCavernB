// The deck's middle window (owner, 2026-12-13): the suite-apps section
// expands from 2 to 6 icons so the deck can be smaller, while the anchors
// (Home · Projects · Search | Map · Split) and the right cluster
// (Notifications · Profile · Sound · Settings) always stand. Collapsed,
// the window shows the current app and the next in workflow order;
// expanded to 6 it is a window that follows the current app. Apps past
// the window stay reachable by expanding, the Map, or their Caps keys —
// Q–P work whatever the visible count, and visible keycaps are the real
// bindings. The chosen count is this device's, kept like the island's
// size and the split button (localStorage + an event the deck hears).

export const DECK_APPS_MIN = 2;
export const DECK_APPS_MAX = 6;
/** Before a choice: collapsed — the smaller deck the owner asked for. */
export const DECK_APPS_DEFAULT = 2;
/** Gap between app buttons in the strip (island.module.css .strip). */
export const DECK_APPS_GAP = 2;
/** A drag must travel this far before it is a drag, not a tap on an app. */
export const DECK_DRAG_THRESHOLD = 6;

export const DECK_APPS_KEY = 'mc_island_deck_apps';
export const DECK_APPS_EVENT = 'mc-island-deck-apps-change';

/** A usable count from whatever was stored: held to the 2–6 detents. */
export function clampDeckApps(value: unknown): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? ''));
  if (!Number.isFinite(n)) return DECK_APPS_DEFAULT;
  return Math.min(DECK_APPS_MAX, Math.max(DECK_APPS_MIN, Math.round(n)));
}

export function readDeckApps(storage?: Pick<Storage, 'getItem'>): number {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    return clampDeckApps(store?.getItem(DECK_APPS_KEY));
  } catch { return DECK_APPS_DEFAULT; }
}

/** Save on this device and tell the deck at once. */
export function writeDeckApps(count: number, storage?: Pick<Storage, 'setItem'>): number {
  const clamped = clampDeckApps(count);
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    store?.setItem(DECK_APPS_KEY, String(clamped));
  } catch { /* private window or full storage: the count still applies for this page via the event */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(DECK_APPS_EVENT));
  return clamped;
}

/**
 * Where the window starts: the current app first (collapsed, that is
 * current + next), pulled back at the end of the row so the window is
 * always full and always contains the current app. No current app
 * (Home, Profile, elsewhere) starts at the workflow's head.
 */
export function deckWindowStart(currentIndex: number, count: number, total: number): number {
  const shown = Math.min(clampDeckApps(count), total);
  if (currentIndex < 0) return 0;
  return Math.min(currentIndex, Math.max(0, total - shown));
}

/** The window itself: `count` apps from `apps`, following the current one. */
export function deckWindow<T>(apps: readonly T[], currentIndex: number, count: number): T[] {
  const start = deckWindowStart(currentIndex, count, apps.length);
  return apps.slice(start, start + Math.min(clampDeckApps(count), apps.length));
}

/** Strip width for a detent: `count` buttons of `pitch` px, gaps between. */
export function deckWidthForCount(count: number, pitch: number): number {
  const shown = clampDeckApps(count);
  return shown * pitch + (shown - 1) * DECK_APPS_GAP;
}

/** The detent a width snaps to: nearest count, held to 2–6 (the magnet). */
export function snapDeckCount(width: number, pitch: number): number {
  if (!Number.isFinite(width) || pitch <= 0) return DECK_APPS_DEFAULT;
  return clampDeckApps(Math.round((width + DECK_APPS_GAP) / (pitch + DECK_APPS_GAP)));
}

/** Width while dragging: follows the pointer, held between the 2 and 6 detents. */
export function dragDeckWidth(startWidth: number, dx: number, pitch: number): number {
  return Math.min(deckWidthForCount(DECK_APPS_MAX, pitch), Math.max(deckWidthForCount(DECK_APPS_MIN, pitch), startWidth + dx));
}

/** How many icons to render at a live width: the partly revealed next one included. */
export function deckRenderCount(width: number, pitch: number, total: number): number {
  if (pitch <= 0) return Math.min(DECK_APPS_MAX, total);
  const n = Math.ceil((width + DECK_APPS_GAP) / (pitch + DECK_APPS_GAP));
  return Math.min(total, Math.max(DECK_APPS_MIN, n));
}

/** Past the threshold the gesture is a drag: the app under it must not open. */
export function deckDragSuppressesClick(dx: number): boolean {
  return Math.abs(dx) > DECK_DRAG_THRESHOLD;
}

/**
 * How the width moves: the island's own morph spring (the deck's MORPH),
 * except while a pointer holds it (it follows the hand 1:1) and under
 * reduced motion (it snaps, no animation).
 */
export function deckWidthTransition(reducedMotion: boolean, dragging: boolean) {
  return reducedMotion || dragging
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.9 };
}
