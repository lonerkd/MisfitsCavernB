// The custom cursor's dials: a per-device preference set (Settings ›
// Appearance), kept in localStorage like the film grain and the island's
// size. The master on/off predates the dials and keeps its own key; the
// dials sit beside it. Every change is announced on the one event the
// cursor component has always listened to, so a drag in Settings lands on
// the cursor at once.

export const CURSOR_ENABLED_KEY = 'mc_custom_cursor';
export const CURSOR_STYLE_KEY = 'mc_cursor_style';
export const CURSOR_SIZE_KEY = 'mc_cursor_size';
export const CURSOR_TRAIL_KEY = 'mc_cursor_trail';
export const CURSOR_COLOUR_KEY = 'mc_cursor_colour';
export const CURSOR_LABELS_KEY = 'mc_cursor_labels';
export const CURSOR_EVENT = 'mc-cursor-pref-change';

/** The cursor's shapes: the classic dot + ring, either half alone, or the
 * brand's pixel mark standing in for the dot. */
export type CursorStyle = 'classic' | 'dot' | 'ring' | 'pixel';
export const CURSOR_STYLES: readonly CursorStyle[] = ['classic', 'dot', 'ring', 'pixel'];
export const CURSOR_STYLE_DEFAULT: CursorStyle = 'classic';

/** Where the cursor's accent comes from: the theme's accent, or plain ink. */
export type CursorColour = 'accent' | 'ink';
export const CURSOR_COLOURS: readonly CursorColour[] = ['accent', 'ink'];
export const CURSOR_COLOUR_DEFAULT: CursorColour = 'accent';

/** Size is a multiplier on every part: 0.8× discreet, 1.4× bold. The same
 * range idiom as the island's size slider. */
export const CURSOR_SIZE_MIN = 0.8;
export const CURSOR_SIZE_MAX = 1.4;
export const CURSOR_SIZE_STEP = 0.05;
export const CURSOR_SIZE_DEFAULT = 1;

/** Trail is the ring's lag as a 0–1 dial: 0 snaps to the dot, 1 floats.
 * The default sits near the feel the fixed 0.28 lerp always shipped. */
export const CURSOR_TRAIL_MIN = 0;
export const CURSOR_TRAIL_MAX = 1;
export const CURSOR_TRAIL_STEP = 0.05;
export const CURSOR_TRAIL_DEFAULT = 0.4;

export const CURSOR_LABELS_DEFAULT = true;

function stored(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function store(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch {}
  window.dispatchEvent(new Event(CURSOR_EVENT));
}

/** A usable style from whatever was stored: the default for anything that isn't one of the four. */
export function clampCursorStyle(value: unknown): CursorStyle {
  return typeof value === 'string' && (CURSOR_STYLES as readonly string[]).includes(value)
    ? (value as CursorStyle)
    : CURSOR_STYLE_DEFAULT;
}

/** A usable colour source from whatever was stored. */
export function clampCursorColour(value: unknown): CursorColour {
  return typeof value === 'string' && (CURSOR_COLOURS as readonly string[]).includes(value)
    ? (value as CursorColour)
    : CURSOR_COLOUR_DEFAULT;
}

/** A usable size from whatever was stored: the default when missing or junk, held within the slider's range. */
export function clampCursorSize(value: unknown): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? ''));
  if (!Number.isFinite(n)) return CURSOR_SIZE_DEFAULT;
  return Math.min(CURSOR_SIZE_MAX, Math.max(CURSOR_SIZE_MIN, Math.round(n * 100) / 100));
}

/** A usable trail from whatever was stored: the default when missing or junk, held within the slider's range. */
export function clampCursorTrail(value: unknown): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? ''));
  if (!Number.isFinite(n)) return CURSOR_TRAIL_DEFAULT;
  return Math.min(CURSOR_TRAIL_MAX, Math.max(CURSOR_TRAIL_MIN, Math.round(n * 100) / 100));
}

/** The master switch: on unless the stored word is 'off' (the key predates the dials and keeps its on/off words). */
export function readCursorEnabled(): boolean {
  return stored(CURSOR_ENABLED_KEY) !== 'off';
}

export function readCursorStyle(): CursorStyle {
  return clampCursorStyle(stored(CURSOR_STYLE_KEY));
}

export function readCursorSize(): number {
  return clampCursorSize(stored(CURSOR_SIZE_KEY));
}

export function readCursorTrail(): number {
  return clampCursorTrail(stored(CURSOR_TRAIL_KEY));
}

export function readCursorColour(): CursorColour {
  return clampCursorColour(stored(CURSOR_COLOUR_KEY));
}

/** The ring's little word chips (DRAG / VIEW / ?): shown unless switched off. */
export function readCursorLabels(): boolean {
  return stored(CURSOR_LABELS_KEY) !== 'off';
}

export interface CursorPrefs {
  style: CursorStyle;
  size: number;
  trail: number;
  colour: CursorColour;
  labels: boolean;
}

/** Every dial at once, as the cursor component wants them. */
export function readCursorPrefs(): CursorPrefs {
  return {
    style: readCursorStyle(),
    size: readCursorSize(),
    trail: readCursorTrail(),
    colour: readCursorColour(),
    labels: readCursorLabels(),
  };
}

export function writeCursorStyle(value: CursorStyle): CursorStyle {
  const style = clampCursorStyle(value);
  store(CURSOR_STYLE_KEY, style);
  return style;
}

export function writeCursorSize(value: number): number {
  const size = clampCursorSize(value);
  store(CURSOR_SIZE_KEY, String(size));
  return size;
}

export function writeCursorTrail(value: number): number {
  const trail = clampCursorTrail(value);
  store(CURSOR_TRAIL_KEY, String(trail));
  return trail;
}

export function writeCursorColour(value: CursorColour): CursorColour {
  const colour = clampCursorColour(value);
  store(CURSOR_COLOUR_KEY, colour);
  return colour;
}

export function writeCursorLabels(value: boolean): boolean {
  store(CURSOR_LABELS_KEY, value ? 'on' : 'off');
  return value;
}

/** The ring's spring for a trail setting: the dial trades stiffness from
 * snappy (520) to floaty (70), and the damping is always the critical
 * value for that stiffness, so the ring settles onto the pointer and
 * never bounces past it. Trail 0 is the snap — the component skips the
 * spring entirely there. */
export function cursorSpring(trail: unknown): { stiffness: number; damping: number } {
  const t = clampCursorTrail(trail);
  const stiffness = 520 - t * (520 - 70);
  return { stiffness, damping: 2 * Math.sqrt(stiffness) };
}

export interface RingState { x: number; y: number; vx: number; vy: number }

/** One integration step of the ring toward the pointer. `dt` is seconds,
 * clamped so a stalled frame (a hidden tab, a long task) can't sling the
 * ring across the screen on the next one — and integrated in substeps of
 * at most 1/120s, because a single Euler step at the clamp would still
 * overshoot: the clamp bounds the time, the substeps bound the distance.
 * Mutates and returns `s`. */
export function stepRing(s: RingState, tx: number, ty: number, dt: number, spring: { stiffness: number; damping: number }): RingState {
  const h = Math.min(Math.max(dt, 0), 0.05);
  const steps = Math.max(1, Math.ceil(h / (1 / 120)));
  const sh = h / steps;
  for (let i = 0; i < steps; i++) {
    s.vx += ((tx - s.x) * spring.stiffness - s.vx * spring.damping) * sh;
    s.vy += ((ty - s.y) * spring.stiffness - s.vy * spring.damping) * sh;
    s.x += s.vx * sh;
    s.y += s.vy * sh;
  }
  return s;
}
