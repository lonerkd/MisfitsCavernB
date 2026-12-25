// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLoadingHold } from './useLoadingHold';

// The loading system's timing (BACKLOG 3.68): no placeholder for a wait under
// 150 ms, and one that showed stays at least 400 ms.
describe('useLoadingHold', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('a wait that ends before the placeholder shows is not held', () => {
    const { result, rerender } = renderHook(({ l }) => useLoadingHold(l), { initialProps: { l: true } });
    expect(result.current).toBe(true);
    act(() => { vi.advanceTimersByTime(100); });
    rerender({ l: false });
    expect(result.current).toBe(false);
  });

  it('a placeholder that showed stays for the rest of its minimum', () => {
    const { result, rerender } = renderHook(({ l }) => useLoadingHold(l), { initialProps: { l: true } });
    act(() => { vi.advanceTimersByTime(200); }); // shown at 150, 50 ms in
    rerender({ l: false });
    expect(result.current).toBe(true);
    act(() => { vi.advanceTimersByTime(340); }); // 390 ms on screen
    expect(result.current).toBe(true);
    act(() => { vi.advanceTimersByTime(20); }); // past 400
    expect(result.current).toBe(false);
  });

  it('a long wait is not held after it ends', () => {
    const { result, rerender } = renderHook(({ l }) => useLoadingHold(l), { initialProps: { l: true } });
    act(() => { vi.advanceTimersByTime(1000); });
    rerender({ l: false });
    expect(result.current).toBe(false);
  });

  it('a wait that starts again during the hold shows straight through', () => {
    const { result, rerender } = renderHook(({ l }) => useLoadingHold(l), { initialProps: { l: true } });
    act(() => { vi.advanceTimersByTime(200); });
    rerender({ l: false });
    rerender({ l: true });
    expect(result.current).toBe(true);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current).toBe(true);
    rerender({ l: false });
    act(() => { vi.advanceTimersByTime(1); });
    expect(result.current).toBe(false);
  });

  // Every render counts: a single `false` between the wait and the hold paints the content, then the placeholder again.
  it('never lets the content through between the end of the wait and the hold', () => {
    const seen: Array<{ loading: boolean; held: boolean }> = [];
    const { rerender } = renderHook(({ l }) => {
      const held = useLoadingHold(l);
      seen.push({ loading: l, held });
      return held;
    }, { initialProps: { l: true } });
    act(() => { vi.advanceTimersByTime(200); });
    rerender({ l: false });
    expect(seen.filter((r) => !r.loading).map((r) => r.held)).not.toContain(false);
  });
});
