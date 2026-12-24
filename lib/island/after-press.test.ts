import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { afterPress } from './after-press';

describe('afterPress', () => {
  const win = new EventTarget();
  const down = () => win.dispatchEvent(new Event('pointerdown'));
  const up = (kind = 'pointerup') => win.dispatchEvent(new Event(kind));
  let gate: ReturnType<typeof afterPress>;
  beforeEach(() => { vi.useFakeTimers(); gate = afterPress(win); });
  afterEach(() => { gate.dispose(); vi.useRealTimers(); });

  it('waits for the press to end, so the click lands before anything moves', () => {
    const fn = vi.fn();
    down();
    gate.run(fn);
    vi.runAllTimers();
    expect(fn).not.toHaveBeenCalled();
    up();
    expect(fn).not.toHaveBeenCalled(); // the click is dispatched after pointerup, in the same task
    vi.runAllTimers();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('runs on the next task when nothing is pressed (Tab, or a tap already lifted)', () => {
    const fn = vi.fn();
    gate.run(fn);
    expect(fn).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('a cancelled press releases it too', () => {
    const fn = vi.fn();
    down();
    gate.run(fn);
    up('pointercancel');
    vi.runAllTimers();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('cancel drops what is waiting, and typing again keeps the dot', () => {
    const fn = vi.fn();
    down();
    gate.run(fn);
    gate.cancel();
    up();
    gate.run(fn);
    gate.cancel();
    vi.runAllTimers();
    expect(fn).not.toHaveBeenCalled();
  });
});
