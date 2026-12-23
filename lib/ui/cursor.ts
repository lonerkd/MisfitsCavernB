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
export const CURSOR_RING_WEIGHT_KEY = 'mc_cursor_ring_weight';
export const CURSOR_CUSTOM_COLOUR_KEY = 'mc_cursor_custom_colour';
export const CURSOR_PRESS_KEY = 'mc_cursor_press';
export const CURSOR_STRETCH_KEY = 'mc_cursor_stretch';
export const CURSOR_HIDE_TYPING_KEY = 'mc_cursor_hide_typing';
export const CURSOR_EVENT = 'mc-cursor-pref-change';

/** The cursor's shapes: the classic dot + ring, either half alone, or the
 * brand's pixel mark standing in for the dot. */
export type CursorStyle = 'classic' | 'dot' | 'ring' | 'pixel';
export const CURSOR_STYLES: readonly CursorStyle[] = ['classic', 'dot', 'ring', 'pixel'];
export const CURSOR_STYLE_DEFAULT: CursorStyle = 'classic';

/** Where the cursor's accent comes from: the theme's accent, plain ink,
 * the active project's accent, or a colour of the person's own. */
export type CursorColour = 'accent' | 'ink' | 'project' | 'custom';
export const CURSOR_COLOURS: readonly CursorColour[] = ['accent', 'ink', 'project', 'custom'];
export const CURSOR_CUSTOM_COLOUR_DEFAULT = '#e8431a';

/** Ring weight: hairline / standard / bold, in px of ring border. */
export type CursorRingWeight = 'hairline' | 'standard' | 'bold';
export const CURSOR_RING_WEIGHTS: readonly CursorRingWeight[] = ['hairline', 'standard', 'bold'];
export const CURSOR_RING_WEIGHT_DEFAULT: CursorRingWeight = 'standard';
export const CURSOR_RING_WEIGHT_PX: Record<CursorRingWeight, number> = { hairline: 1, standard: 1.5, bold: 2.5 };

/** What a press does: the ring shrinks (the shipped feel), a ripple ring
 * expands from the dot, or nothing. */
export type CursorPress = 'shrink' | 'ripple' | 'none';
export const CURSOR_PRESSES: readonly CursorPress[] = ['shrink', 'ripple', 'none'];
export const CURSOR_PRESS_DEFAULT: CursorPress = 'shrink';
export const CURSOR_STRETCH_DEFAULT = true;
export const CURSOR_HIDE_TYPING_DEFAULT = false;
export const CURSOR_COLOUR_DEFAULT: CursorColour = 'accent';

/** Size is a multiplier on every part: 0.5× discreet, 1.4× bold. House
 * default 0.80× (owner, Dec 12 2026); the floor dropped from 0.8 so the
 * smaller stops exist below it. */
export const CURSOR_SIZE_MIN = 0.5;
export const CURSOR_SIZE_MAX = 1.4;
export const CURSOR_SIZE_STEP = 0.05;
export const CURSOR_SIZE_DEFAULT = 0.8;

/** Trail is the ring's lag as a 0–1 dial: 0 snaps to the dot, 1 floats.
 * House default 25% (owner, Dec 12 2026) — spring stiffness 407.5. */
export const CURSOR_TRAIL_MIN = 0;
export const CURSOR_TRAIL_MAX = 1;
export const CURSOR_TRAIL_STEP = 0.05;
export const CURSOR_TRAIL_DEFAULT = 0.25;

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

export function clampCursorRingWeight(value: unknown): CursorRingWeight {
  return typeof value === 'string' && (CURSOR_RING_WEIGHTS as readonly string[]).includes(value)
    ? (value as CursorRingWeight) : CURSOR_RING_WEIGHT_DEFAULT;
}
export function clampCursorPress(value: unknown): CursorPress {
  return typeof value === 'string' && (CURSOR_PRESSES as readonly string[]).includes(value)
    ? (value as CursorPress) : CURSOR_PRESS_DEFAULT;
}
/** A usable custom colour: a #rrggbb hex, lowercased; junk gets the default. */
export function clampCursorCustomColour(value: unknown): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
    ? value.toLowerCase() : CURSOR_CUSTOM_COLOUR_DEFAULT;
}
/** The accent the cursor actually draws in, from the chosen source. The
 * project accent is validated like a custom colour — a stored value is
 * never trusted into a style unchecked. */
export function resolveCursorAccent(colour: CursorColour, custom: string, projectAccent?: string | null): string {
  if (colour === 'ink') return 'var(--fg)';
  if (colour === 'custom') return clampCursorCustomColour(custom);
  if (colour === 'project' && projectAccent && /^#[0-9a-fA-F]{6}$/.test(projectAccent)) return projectAccent.toLowerCase();
  return 'var(--accent)';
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
  ringWeight: CursorRingWeight;
  customColour: string;
  press: CursorPress;
  stretch: boolean;
  hideWhileTyping: boolean;
}

/** Every dial at once, as the cursor component wants them. */
export function readCursorPrefs(): CursorPrefs {
  return {
    style: readCursorStyle(),
    size: readCursorSize(),
    trail: readCursorTrail(),
    colour: readCursorColour(),
    labels: readCursorLabels(),
    ringWeight: clampCursorRingWeight(stored(CURSOR_RING_WEIGHT_KEY)),
    customColour: clampCursorCustomColour(stored(CURSOR_CUSTOM_COLOUR_KEY)),
    press: clampCursorPress(stored(CURSOR_PRESS_KEY)),
    stretch: stored(CURSOR_STRETCH_KEY) !== 'off',
    hideWhileTyping: stored(CURSOR_HIDE_TYPING_KEY) === 'on',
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

export function writeCursorRingWeight(value: CursorRingWeight): CursorRingWeight {
  const v = clampCursorRingWeight(value); store(CURSOR_RING_WEIGHT_KEY, v); return v;
}
export function writeCursorCustomColour(value: string): string {
  const v = clampCursorCustomColour(value); store(CURSOR_CUSTOM_COLOUR_KEY, v); return v;
}
export function writeCursorPress(value: CursorPress): CursorPress {
  const v = clampCursorPress(value); store(CURSOR_PRESS_KEY, v); return v;
}
export function writeCursorStretch(value: boolean): boolean {
  store(CURSOR_STRETCH_KEY, value ? 'on' : 'off'); return value;
}
export function writeCursorHideWhileTyping(value: boolean): boolean {
  store(CURSOR_HIDE_TYPING_KEY, value ? 'on' : 'off'); return value;
}

/** One-tap cursor presets (owner ask, Dec 12 2026): a preset sets the
 * dials; every dial stays editable after. House is the new defaults. */
export type CursorPreset = 'house' | 'discreet' | 'bold' | 'pixel';
export const CURSOR_PRESETS: Record<CursorPreset, Partial<CursorPrefs>> = {
  house: { style: 'classic', size: CURSOR_SIZE_DEFAULT, trail: CURSOR_TRAIL_DEFAULT, colour: 'accent', labels: true, ringWeight: 'standard', press: 'shrink', stretch: true, hideWhileTyping: false },
  discreet: { style: 'dot', size: 0.6, trail: 0.15, colour: 'ink', labels: false, ringWeight: 'hairline', press: 'none', stretch: false },
  bold: { style: 'ring', size: 1.2, trail: 0.35, colour: 'accent', labels: true, ringWeight: 'bold', press: 'ripple', stretch: true },
  pixel: { style: 'pixel', size: 0.9, trail: CURSOR_TRAIL_DEFAULT, colour: 'accent', labels: true, ringWeight: 'standard', press: 'shrink', stretch: true },
};
export function applyCursorPreset(preset: CursorPreset): CursorPrefs {
  const p = CURSOR_PRESETS[preset];
  if (p.style) writeCursorStyle(p.style);
  if (p.size != null) writeCursorSize(p.size);
  if (p.trail != null) writeCursorTrail(p.trail);
  if (p.colour) writeCursorColour(p.colour);
  if (p.labels != null) writeCursorLabels(p.labels);
  if (p.ringWeight) writeCursorRingWeight(p.ringWeight);
  if (p.press) writeCursorPress(p.press);
  if (p.stretch != null) writeCursorStretch(p.stretch);
  if (p.hideWhileTyping != null) writeCursorHideWhileTyping(p.hideWhileTyping);
  return readCursorPrefs();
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
