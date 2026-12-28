import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLayerHold, HOLD_MS, LATCH_IDLE_MS, MOMENTARY_HOLD_MS, resolveLayerHold, type LayerHoldState } from './layerHold';

afterEach(() => { vi.useRealTimers(); });

function setup(key: Parameters<typeof createLayerHold>[0] = 'control') {
  vi.useFakeTimers();
  const seen: LayerHoldState[] = [];
  const h = createLayerHold(key, { onChange: (s) => seen.push(s) });
  return { h, seen };
}

describe('the hold-to-show-keys layer', () => {
  it('hold Ctrl alone: peek at the threshold, latch on release, a second tap lets go', () => {
    const { h, seen } = setup();
    h.keydown({ key: 'Control' });
    vi.advanceTimersByTime(HOLD_MS - 1);
    expect(h.state()).toBe('arming');
    vi.advanceTimersByTime(1);
    expect(h.state()).toBe('peek');
    h.keydown({ key: 'Control', repeat: true }); // auto-repeat changes nothing
    h.keyup({ key: 'Control' });
    expect(h.state()).toBe('latched');
    h.keydown({ key: 'Control' });
    h.keyup({ key: 'Control' });
    expect(h.state()).toBe('idle');
    expect(seen).toEqual(['arming', 'peek', 'latched', 'idle']);
  });

  it('a short tap does nothing', () => {
    const { h } = setup();
    h.keydown({ key: 'Control' });
    vi.advanceTimersByTime(HOLD_MS - 100);
    h.keyup({ key: 'Control' });
    vi.advanceTimersByTime(HOLD_MS * 2);
    expect(h.state()).toBe('idle');
  });

  it('Ctrl+C (another key with it down) is the shortcut, never the layer — even after the threshold', () => {
    const { h } = setup();
    h.keydown({ key: 'Control' });
    h.keydown({ key: 'c' });
    vi.advanceTimersByTime(HOLD_MS * 2);
    h.keyup({ key: 'Control' });
    expect(h.state()).toBe('idle');
    h.keydown({ key: 'Control' });
    vi.advanceTimersByTime(HOLD_MS);
    expect(h.state()).toBe('peek');
    h.keydown({ key: 'Tab' }); // Ctrl+Tab after the peek: the browser's tab switch
    h.keyup({ key: 'Control' });
    expect(h.state()).toBe('idle');
  });

  it('a mouse press or wheel while held is Ctrl+click / Ctrl+scroll, not the layer', () => {
    const { h } = setup();
    h.keydown({ key: 'Control' });
    vi.advanceTimersByTime(HOLD_MS);
    h.interrupt();
    h.keyup({ key: 'Control' });
    expect(h.state()).toBe('idle');
  });

  it('once latched: keys keep it, quiet ends it, release ends it', () => {
    const { h } = setup();
    h.keydown({ key: 'Control' });
    vi.advanceTimersByTime(HOLD_MS);
    h.keyup({ key: 'Control' });
    vi.advanceTimersByTime(LATCH_IDLE_MS - 1000);
    h.touch();
    vi.advanceTimersByTime(LATCH_IDLE_MS - 1000);
    expect(h.state()).toBe('latched');
    vi.advanceTimersByTime(1000);
    expect(h.state()).toBe('idle');
    h.keydown({ key: 'Control' });
    vi.advanceTimersByTime(HOLD_MS);
    h.keyup({ key: 'Control' });
    h.release();
    expect(h.state()).toBe('idle');
  });

  it('another hold key, and off', () => {
    const alt = setup('alt').h;
    alt.keydown({ key: 'Control' });
    vi.advanceTimersByTime(HOLD_MS);
    expect(alt.state()).toBe('idle');
    alt.keydown({ key: 'Alt' });
    vi.advanceTimersByTime(HOLD_MS);
    expect(alt.state()).toBe('peek');
    const off = setup('off').h;
    off.keydown({ key: 'Control' });
    vi.advanceTimersByTime(HOLD_MS);
    expect(off.state()).toBe('idle');
  });

  it('reads the stored choice tolerantly', () => {
    expect(resolveLayerHold(undefined)).toBe('control');
    expect(resolveLayerHold('shift')).toBe('shift');
    expect(resolveLayerHold('off')).toBe('off');
    expect(resolveLayerHold('caps')).toBe('control');
  });
});

describe('the way in follows the keymap (Settings › Island)', () => {
  it('Caps Lock and the hold key are each the person’s choice; junk reads as the house map', async () => {
    const { resolveKeymap } = await import('./keymap');
    expect(resolveKeymap({})).toMatchObject({ capsLock: true, layerHold: 'control' });
    expect(resolveKeymap({ island: { caps: 'off', hold: 'alt' } })).toMatchObject({ capsLock: false, layerHold: 'alt' });
    expect(resolveKeymap({ island: { hold: 'off' } })).toMatchObject({ capsLock: true, layerHold: 'off' });
    expect(resolveKeymap({ island: { hold: 'space', caps: 'maybe' } })).toMatchObject({ capsLock: true, layerHold: 'control' });
    // Neither choice can take an island verb's key or raise a conflict.
    expect(resolveKeymap({ island: { caps: 'off', hold: 'shift' } }).conflicts).toEqual([]);
  });
  it('momentary: up at the short threshold, gone the moment the key is let go, never latched', () => {
    vi.useFakeTimers();
    const seen: LayerHoldState[] = [];
    const h = createLayerHold('control', { momentary: true, onChange: (s) => seen.push(s) });
    h.keydown({ key: 'Control' });
    vi.advanceTimersByTime(MOMENTARY_HOLD_MS);
    expect(h.state()).toBe('peek');
    h.keyup({ key: 'Control' });
    expect(h.state()).toBe('idle');
    vi.advanceTimersByTime(LATCH_IDLE_MS);
    expect(seen).toEqual(['arming', 'peek', 'idle']);
  });
});
