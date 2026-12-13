import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  CURSOR_ENABLED_KEY,
  CURSOR_STYLE_KEY,
  CURSOR_SIZE_KEY,
  CURSOR_TRAIL_KEY,
  CURSOR_COLOUR_KEY,
  CURSOR_LABELS_KEY,
  CURSOR_EVENT,
  CURSOR_SIZE_MIN,
  CURSOR_SIZE_MAX,
  CURSOR_SIZE_DEFAULT,
  CURSOR_TRAIL_MIN,
  CURSOR_TRAIL_MAX,
  CURSOR_TRAIL_DEFAULT,
  clampCursorStyle,
  clampCursorColour,
  clampCursorSize,
  clampCursorTrail,
  cursorSpring,
  stepRing,
  readCursorEnabled,
  readCursorPrefs,
  writeCursorStyle,
  writeCursorSize,
  writeCursorTrail,
  writeCursorColour,
  writeCursorLabels,
  CURSOR_SIZE_STEP, CURSOR_TRAIL_STEP,
  clampCursorRingWeight, clampCursorPress, clampCursorCustomColour, resolveCursorAccent,
  applyCursorPreset, CURSOR_PRESETS, writeCursorHideWhileTyping,
  type RingState,
} from './cursor';

describe('cursor constants', () => {
  it('exports the storage keys and the change event the component has always used', () => {
    expect(CURSOR_ENABLED_KEY).toBe('mc_custom_cursor');
    expect(CURSOR_STYLE_KEY).toBe('mc_cursor_style');
    expect(CURSOR_SIZE_KEY).toBe('mc_cursor_size');
    expect(CURSOR_TRAIL_KEY).toBe('mc_cursor_trail');
    expect(CURSOR_COLOUR_KEY).toBe('mc_cursor_colour');
    expect(CURSOR_LABELS_KEY).toBe('mc_cursor_labels');
    expect(CURSOR_EVENT).toBe('mc-cursor-pref-change');
  });

  it('house defaults (Dec 12 2026): 0.80x, floor 0.50x, trail 25%', () => {
    expect(CURSOR_SIZE_MIN).toBe(0.5);
    expect(CURSOR_SIZE_MAX).toBe(1.4);
    expect(CURSOR_SIZE_DEFAULT).toBe(0.8);
    expect(CURSOR_TRAIL_DEFAULT).toBe(0.25);
    // Defaults sit on their slider grids.
    expect((CURSOR_SIZE_DEFAULT - CURSOR_SIZE_MIN) / CURSOR_SIZE_STEP).toBeCloseTo(6);
    expect(CURSOR_TRAIL_DEFAULT / CURSOR_TRAIL_STEP).toBeCloseTo(5);
    expect(cursorSpring(CURSOR_TRAIL_DEFAULT).stiffness).toBeCloseTo(407.5);
  });

  it('the trail range runs from snap to floaty', () => {
    expect(CURSOR_TRAIL_MIN).toBe(0);
    expect(CURSOR_TRAIL_MAX).toBe(1);
  });
});

describe('clamps', () => {
  it('style falls back to classic for anything unknown', () => {
    expect(clampCursorStyle('pixel')).toBe('pixel');
    expect(clampCursorStyle('dot')).toBe('dot');
    expect(clampCursorStyle('sparkly')).toBe('classic');
    expect(clampCursorStyle(undefined)).toBe('classic');
    expect(clampCursorStyle(7)).toBe('classic');
  });

  it('colour falls back to the theme accent', () => {
    expect(clampCursorColour('ink')).toBe('ink');
    expect(clampCursorColour('accent')).toBe('accent');
    expect(clampCursorColour('#ff00ff')).toBe('accent');
    expect(clampCursorColour('project')).toBe('project');
    expect(clampCursorColour('custom')).toBe('custom');
    expect(clampCursorColour(null)).toBe('accent');
  });

  it('size clamps into the slider range and defaults on junk', () => {
    expect(clampCursorSize(1.2)).toBe(1.2);
    expect(clampCursorSize('0.9')).toBe(0.9);
    expect(clampCursorSize(3)).toBe(CURSOR_SIZE_MAX);
    expect(clampCursorSize(0.1)).toBe(CURSOR_SIZE_MIN);
    expect(clampCursorSize('big')).toBe(CURSOR_SIZE_DEFAULT);
    expect(clampCursorSize(undefined)).toBe(CURSOR_SIZE_DEFAULT);
  });

  it('trail clamps into the slider range and defaults on junk', () => {
    expect(clampCursorTrail(0)).toBe(0);
    expect(clampCursorTrail(0.65)).toBe(0.65);
    expect(clampCursorTrail(2)).toBe(CURSOR_TRAIL_MAX);
    expect(clampCursorTrail(-1)).toBe(CURSOR_TRAIL_MIN);
    expect(clampCursorTrail('floaty')).toBe(CURSOR_TRAIL_DEFAULT);
  });
});

describe('the spring', () => {
  it('trail trades stiffness from snappy to floaty, always critically damped', () => {
    const snap = cursorSpring(0);
    const floaty = cursorSpring(1);
    expect(snap.stiffness).toBeGreaterThan(floaty.stiffness);
    for (const s of [snap, floaty, cursorSpring(CURSOR_TRAIL_DEFAULT)]) {
      expect(s.damping).toBeCloseTo(2 * Math.sqrt(s.stiffness), 6);
    }
  });

  it('the ring settles on the target without bouncing past it', () => {
    const spring = cursorSpring(CURSOR_TRAIL_DEFAULT);
    const s: RingState = { x: 0, y: 0, vx: 0, vy: 0 };
    for (let i = 0; i < 240; i++) {
      stepRing(s, 100, 40, 1 / 60, spring);
      expect(s.x).toBeLessThanOrEqual(100.5);
      expect(s.y).toBeLessThanOrEqual(40.5);
    }
    expect(s.x).toBeCloseTo(100, 1);
    expect(s.y).toBeCloseTo(40, 1);
    expect(Math.abs(s.vx)).toBeLessThan(1);
  });

  it('a stalled frame cannot sling the ring: dt is clamped', () => {
    const spring = cursorSpring(1);
    const s: RingState = { x: 0, y: 0, vx: 0, vy: 0 };
    stepRing(s, 1000, 0, 10, spring);
    expect(Number.isFinite(s.x)).toBe(true);
    expect(s.x).toBeLessThan(100);
  });
});

describe('read and write', () => {
  // The lib suites run without a browser: stand in a device — a Map for
  // storage, a window that records what it is told to announce.
  let store: Map<string, string>;
  let dispatched: Event[];

  beforeEach(() => {
    store = new Map();
    dispatched = [];
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
    };
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', {
      localStorage: storage,
      dispatchEvent: (e: Event) => { dispatched.push(e); return true; },
    });
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  it('reads the defaults when nothing is stored', () => {
    expect(readCursorEnabled()).toBe(true);
    expect(readCursorPrefs()).toEqual({
      style: 'classic', size: 0.8, trail: 0.25, colour: 'accent', labels: true,
      ringWeight: 'standard', customColour: '#e8431a', press: 'shrink', stretch: true, hideWhileTyping: false,
    });
  });

  it('the master switch reads its old on/off words', () => {
    store.set(CURSOR_ENABLED_KEY, 'off');
    expect(readCursorEnabled()).toBe(false);
    store.set(CURSOR_ENABLED_KEY, 'on');
    expect(readCursorEnabled()).toBe(true);
  });

  it('a write is what the next read sees, for every dial', () => {
    writeCursorStyle('pixel');
    writeCursorSize(1.3);
    writeCursorTrail(0.85);
    writeCursorColour('ink');
    writeCursorLabels(false);
    expect(readCursorPrefs()).toMatchObject({ style: 'pixel', size: 1.3, trail: 0.85, colour: 'ink', labels: false });
  });

  it('writes are clamped before they are stored', () => {
    expect(writeCursorSize(9)).toBe(CURSOR_SIZE_MAX);
    expect(store.get(CURSOR_SIZE_KEY)).toBe(String(CURSOR_SIZE_MAX));
    expect(writeCursorTrail(-2)).toBe(CURSOR_TRAIL_MIN);
    expect(store.get(CURSOR_TRAIL_KEY)).toBe(String(CURSOR_TRAIL_MIN));
  });

  it('labels store as on/off words', () => {
    writeCursorLabels(false);
    expect(store.get(CURSOR_LABELS_KEY)).toBe('off');
    writeCursorLabels(true);
    expect(store.get(CURSOR_LABELS_KEY)).toBe('on');
  });

  it('every write announces itself on the cursor event', () => {
    writeCursorStyle('dot');
    writeCursorSize(1.1);
    writeCursorTrail(0.2);
    writeCursorColour('ink');
    writeCursorLabels(true);
    expect(dispatched.map(e => e.type)).toEqual([CURSOR_EVENT, CURSOR_EVENT, CURSOR_EVENT, CURSOR_EVENT, CURSOR_EVENT]);
  });

  it('new dials clamp, resolve and preset', () => {
    expect(clampCursorRingWeight('bold')).toBe('bold');
    expect(clampCursorRingWeight('chunky')).toBe('standard');
    expect(clampCursorPress('ripple')).toBe('ripple');
    expect(clampCursorPress('explode')).toBe('shrink');
    expect(clampCursorCustomColour('#AABBCC')).toBe('#aabbcc');
    expect(clampCursorCustomColour('red')).toBe('#e8431a');
    expect(resolveCursorAccent('project', '#111111', '#22CC88')).toBe('#22cc88');
    expect(resolveCursorAccent('project', '#111111', 'not-a-colour')).toBe('var(--accent)');
    expect(resolveCursorAccent('custom', '#123456')).toBe('#123456');
    expect(resolveCursorAccent('ink', '#123456')).toBe('var(--fg)');
    const discreet = applyCursorPreset('discreet');
    expect(discreet).toMatchObject({ style: 'dot', size: 0.6, trail: 0.15, labels: false });
    writeCursorHideWhileTyping(true);
    expect(applyCursorPreset('house')).toMatchObject({ style: 'classic', size: 0.8, trail: 0.25, hideWhileTyping: false });
    expect(Object.keys(CURSOR_PRESETS)).toEqual(['house', 'discreet', 'bold', 'pixel']);
  });

  it('junk in storage reads as the defaults, never as a crash', () => {
    store.set(CURSOR_STYLE_KEY, 'sparkly');
    store.set(CURSOR_SIZE_KEY, 'huge');
    store.set(CURSOR_TRAIL_KEY, 'forever');
    store.set(CURSOR_COLOUR_KEY, '#123456');
    expect(readCursorPrefs()).toEqual({
      style: 'classic', size: 0.8, trail: 0.25, colour: 'accent', labels: true,
      ringWeight: 'standard', customColour: '#e8431a', press: 'shrink', stretch: true, hideWhileTyping: false,
    });
  });
});
