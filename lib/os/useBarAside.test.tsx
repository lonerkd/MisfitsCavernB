// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useBarAside } from './useBarAside';

const typable = (el: Element | null) => el instanceof HTMLInputElement;
const tick = () => act(() => { vi.runAllTimers(); });
let input: HTMLInputElement;

beforeEach(() => { vi.useFakeTimers(); input = document.body.appendChild(document.createElement('input')); });
afterEach(() => { cleanup(); input.remove(); vi.useRealTimers(); });

describe('useBarAside', () => {
  it('steps aside at once on focus, and comes back after blur', () => {
    const { result } = renderHook(() => useBarAside(0, typable));
    act(() => input.focus());
    expect(result.current).toBe('rising');
    act(() => input.blur());
    tick();
    expect(result.current).toBe('off');
  });

  it('stays aside while the press that took focus is still down, so the bar cannot take the release', () => {
    const { result } = renderHook(() => useBarAside(0, typable));
    act(() => input.focus());
    act(() => { window.dispatchEvent(new Event('pointerdown')); input.blur(); });
    tick();
    expect(result.current).toBe('rising');
    act(() => { window.dispatchEvent(new Event('pointerup')); });
    tick();
    expect(result.current).toBe('off');
  });

  it('a new field before the release keeps the bar aside', () => {
    const { result } = renderHook(() => useBarAside(0, typable));
    act(() => input.focus());
    act(() => { window.dispatchEvent(new Event('pointerdown')); input.blur(); input.focus(); window.dispatchEvent(new Event('pointerup')); });
    tick();
    expect(result.current).toBe('rising');
  });
});
