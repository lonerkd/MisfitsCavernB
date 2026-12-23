// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ScrollingTitle } from './ScrollingTitle';

// jsdom has no layout: sizes are stubbed per element below, and the ResizeObserver the component
// watches is a fake whose callback the test fires by hand after the stubbed sizes change.
let reduced = false;
let roFire: (() => void) | null = null;

class FakeResizeObserver {
  constructor(cb: ResizeObserverCallback) { roFire = () => cb([], this as unknown as ResizeObserver); }
  observe() {}
  unobserve() {}
  disconnect() {}
}

const setSize = (el: Element, prop: 'scrollWidth' | 'clientWidth', value: number) =>
  Object.defineProperty(el, prop, { value, configurable: true });

beforeEach(() => {
  reduced = false;
  roFire = null;
  window.matchMedia = ((q: string) => ({
    matches: q.includes('prefers-reduced-motion') ? reduced : false,
    media: q, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false, onchange: null,
  })) as unknown as typeof window.matchMedia;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const parts = (container: HTMLElement) => {
  const wrap = container.firstElementChild as HTMLElement;
  const inner = wrap.firstElementChild as HTMLElement;
  return { wrap, inner };
};

/** Give the title a slot of `slot` px and a full width of `full` px, then let the observer report it. */
const measure = (container: HTMLElement, slot: number, full: number) => {
  const { wrap, inner } = parts(container);
  setSize(wrap, 'clientWidth', slot);
  setSize(inner, 'scrollWidth', full);
  act(() => { roFire?.(); });
  return parts(container);
};

describe('ScrollingTitle', () => {
  it('shows the title', () => {
    render(<ScrollingTitle text="The Nine Muses" />);
    expect(screen.getByText('The Nine Muses')).toBeTruthy();
  });

  it('a title that fits never scrolls', () => {
    const { container } = render(<ScrollingTitle text="Short" />);
    const { inner } = measure(container, 200, 80);
    expect(inner.dataset.scrolling).toBeUndefined();
    expect(inner.style.getPropertyValue('--st-shift')).toBe('');
  });

  it('a title that overflows scrolls by exactly the hidden distance, at reading pace', () => {
    const { container } = render(<ScrollingTitle text="A Very Long Song Title Indeed" />);
    const { inner } = measure(container, 120, 300);
    expect(inner.dataset.scrolling).toBe('true');
    expect(inner.style.getPropertyValue('--st-shift')).toBe('-180px');
    // 180 hidden px at 30 px/s, the scroll out being 35% of the cycle.
    expect(parseFloat(inner.style.getPropertyValue('--st-duration'))).toBeCloseTo(180 / 30 / 0.35, 1);
  });

  it('a title that only just overflows still gets the calm minimum cycle', () => {
    const { container } = render(<ScrollingTitle text="Barely Too Long" />);
    const { inner } = measure(container, 120, 130);
    expect(inner.dataset.scrolling).toBe('true');
    expect(inner.style.getPropertyValue('--st-duration')).toBe('5s');
  });

  it('starts scrolling when the slot shrinks under a title that used to fit', () => {
    const { container } = render(<ScrollingTitle text="The Nine Muses Sing" />);
    let inner = measure(container, 300, 200).inner;
    expect(inner.dataset.scrolling).toBeUndefined();
    inner = measure(container, 120, 200).inner;
    expect(inner.dataset.scrolling).toBe('true');
    expect(inner.style.getPropertyValue('--st-shift')).toBe('-80px');
  });

  it('under reduced motion an overflowing title stays put behind its ellipsis', () => {
    reduced = true;
    const { container } = render(<ScrollingTitle text="A Very Long Song Title Indeed" />);
    const { inner } = measure(container, 120, 300);
    expect(inner.dataset.scrolling).toBeUndefined();
    expect(inner.style.getPropertyValue('--st-shift')).toBe('');
  });
});
