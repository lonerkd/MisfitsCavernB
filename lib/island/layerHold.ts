// The keys layer without Caps Lock (owner, 2026-12-19: "if someone doesn't
// want to use that, is there an alternative… like a hold"). Hold one key on
// its own — Alt (Option on a Mac) by default, chosen in Settings › Island — for HOLD_MS and
// the deck comes up with its keycaps showing; let go and the layer stays on
// (latched), so Tab, Q–P, 1–9, 0, ~ and the rest work exactly as they do
// with Caps Lock on, with no key held. It ends on Escape, on a second tap
// of the same key, after LATCH_IDLE_MS without a key, when focus goes into
// a text field, or when the page changes.
//
// Ordinary shortcuts are never taken: pressing any other key while the
// hold key is down (Ctrl+C, Ctrl+Tab…) is that shortcut and nothing else,
// and so is a mouse press or wheel (Ctrl+click, Ctrl+scroll). A tap shorter
// than HOLD_MS does nothing. This file is the timing alone, with no DOM, so
// it is tested on its own; the island wires it (EcosystemTaskbar).

export type LayerHoldKey = 'control' | 'alt' | 'shift' | 'meta' | 'off';

export const LAYER_HOLD_KEYS: ReadonlyArray<{ id: LayerHoldKey; label: string }> = [
  { id: 'control', label: 'Ctrl' },
  { id: 'alt', label: 'Alt (Option on a Mac)' },
  { id: 'shift', label: 'Shift' },
  { id: 'meta', label: '⌘ / Windows key' },
  { id: 'off', label: 'No hold' },
];

export const DEFAULT_LAYER_HOLD: LayerHoldKey = 'alt'; // Ctrl+1–8, W, T, N belong to the browser and cannot be taken (2026-12-28)
export const HOLD_MS = 500;
/** Momentary mode (owner, 2026-12-28): the layer shows only while the key is held, so it comes up sooner and never latches. */
export const MOMENTARY_HOLD_MS = 220;
export const LATCH_IDLE_MS = 12_000;

const KEY_NAME: Record<Exclude<LayerHoldKey, 'off'>, string> = { control: 'Control', alt: 'Alt', shift: 'Shift', meta: 'Meta' };

/** Short name for hints: "Ctrl", "Alt", "Shift", "⌘". */
export function layerHoldLabel(key: LayerHoldKey): string {
  return key === 'off' ? '' : key === 'control' ? 'Ctrl' : key === 'alt' ? 'Alt' : key === 'shift' ? 'Shift' : '⌘';
}

/** The stored choice (keymap overrides' island.hold), read tolerantly: anything unknown is the house default. */
export function resolveLayerHold(raw: unknown): LayerHoldKey {
  return LAYER_HOLD_KEYS.some((k) => k.id === raw) ? (raw as LayerHoldKey) : DEFAULT_LAYER_HOLD;
}

export type LayerHoldState = 'idle' | 'arming' | 'peek' | 'latched';

export interface LayerHoldEvents {
  /** The state changed (arming is silent: only peek, latched and idle are shown). */
  onChange: (state: LayerHoldState) => void;
  /**
   * Momentary (the house default): the layer is up only while the key is held,
   * keys pressed with it are the layer's, and letting go ends it. Never latched.
   */
  momentary?: boolean;
}

export interface LayerHold {
  keydown: (e: { key: string; repeat?: boolean }) => void;
  keyup: (e: { key: string }) => void;
  /** A mouse press, a wheel, the window losing focus: the hold was something else. */
  interrupt: () => void;
  /** Escape, a page change, focus into a field: the layer goes away. */
  release: () => void;
  /** A key the layer used: the idle timer starts again. */
  touch: () => void;
  state: () => LayerHoldState;
  dispose: () => void;
}

export function createLayerHold(holdKey: LayerHoldKey, events: LayerHoldEvents, timers: Pick<typeof globalThis, 'setTimeout' | 'clearTimeout'> = globalThis): LayerHold {
  let state: LayerHoldState = 'idle';
  let timer: ReturnType<typeof setTimeout> | null = null;
  let idle: ReturnType<typeof setTimeout> | null = null;
  /** Latched, and the hold key went down again: a tap of it lets go on keyup. */
  let tapping = false;
  const name = holdKey === 'off' ? null : KEY_NAME[holdKey];

  const set = (next: LayerHoldState) => {
    if (next === state) return;
    state = next;
    events.onChange(next);
  };
  const stopTimer = () => { if (timer) { timers.clearTimeout(timer); timer = null; } };
  const stopIdle = () => { if (idle) { timers.clearTimeout(idle); idle = null; } };
  const armIdle = () => { stopIdle(); idle = timers.setTimeout(() => { idle = null; release(); }, LATCH_IDLE_MS); };
  const release = () => { stopTimer(); stopIdle(); tapping = false; set('idle'); };

  return {
    keydown(e) {
      if (!name) return;
      if (e.key === name) {
        if (e.repeat) return;
        if (state === 'latched') { tapping = true; return; }
        if (state === 'idle') {
          set('arming');
          timer = timers.setTimeout(() => { timer = null; if (state === 'arming') set('peek'); }, events.momentary ? MOMENTARY_HOLD_MS : HOLD_MS);
        }
        return;
      }
      // Another key with the hold key down: an ordinary shortcut, not the layer.
      if (state === 'arming' || state === 'peek') { stopTimer(); set('idle'); }
      if (tapping) tapping = false;
    },
    keyup(e) {
      if (!name || e.key !== name) return;
      if (state === 'arming') { stopTimer(); set('idle'); return; } // a tap: nothing
      if (state === 'peek') { if (events.momentary) { set('idle'); return; } set('latched'); armIdle(); return; }
      if (state === 'latched' && tapping) { release(); }
    },
    interrupt() {
      if (state === 'arming' || state === 'peek') { stopTimer(); set('idle'); }
      tapping = false;
    },
    release,
    touch() { if (state === 'latched') armIdle(); },
    state: () => state,
    dispose() { stopTimer(); stopIdle(); },
  };
}
