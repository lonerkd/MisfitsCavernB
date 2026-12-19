// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import CustomCursor from './CustomCursor';

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('hover: hover'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); document.body.className = ''; });

describe('CustomCursor', () => {
  it('does not blend against the page (that inverted it on light themes) and keeps a halo in the page colour', () => {
    const { container } = render(<CustomCursor />);
    act(() => { document.body.dispatchEvent(new MouseEvent('mousemove', { clientX: 10, clientY: 10, bubbles: true })); });
    const parts = Array.from(container.querySelectorAll<HTMLElement>('div[aria-hidden]'));
    expect(parts).toHaveLength(2);
    for (const el of parts) expect(el.style.mixBlendMode).not.toBe('difference');
    const dot = parts[0];
    expect(dot.style.boxShadow).toContain('var(--bg)');
    expect(dot.style.background).toContain('var(--fg)');
  });
  it('draws nothing without a fine pointer', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    const { container } = render(<CustomCursor />);
    expect(container.querySelectorAll('div[aria-hidden]')).toHaveLength(0);
  });
});

function partsOf(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('div[aria-hidden]'));
}

function moveOnto(el: Element, x = 40, y = 40) {
  act(() => { el.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true })); });
}

describe('CustomCursor modes', () => {
  it('an explicit data-cursor="grab" gives the square ring and its DRAG chip', () => {
    const { container } = render(<><div data-cursor="grab"><span>strip</span></div><CustomCursor /></>);
    moveOnto(container.querySelector('span')!);
    const ring = partsOf(container)[1];
    expect(ring.style.borderRadius).toBe('8px');
    expect(ring.textContent).toContain('DRAG');
  });

  it('data-cursor="resize" gives the wide flat ring of a pane splitter', () => {
    const { container } = render(<><div data-cursor="resize"><span>split</span></div><CustomCursor /></>);
    moveOnto(container.querySelector('span')!);
    const ring = partsOf(container)[1];
    // At the house size 0.80x (Dec 12 2026): 48x22 scaled.
    expect(ring.style.width).toBe('38px');
    expect(ring.style.height).toBe('18px');
  });

  it('data-cursor="busy" sets the ring spinning', () => {
    const { container } = render(<><div data-cursor="busy"><span>working</span></div><CustomCursor /></>);
    moveOnto(container.querySelector('span')!);
    const ring = partsOf(container)[1];
    const arc = Array.from(ring.querySelectorAll('span')).find(s => s.style.animation.includes('mc-cursor-spin'));
    expect(arc).toBeTruthy();
  });

  it('a busy region speaks for the button inside it', () => {
    const { container } = render(<><div aria-busy="true"><button type="button">Save</button></div><CustomCursor /></>);
    moveOnto(container.querySelector('button')!);
    const ring = partsOf(container)[1];
    const arc = Array.from(ring.querySelectorAll('span')).find(s => s.style.animation.includes('mc-cursor-spin'));
    expect(arc).toBeTruthy();
  });

  it('a data-cursor word the cursor does not know falls back to inference', () => {
    const { container } = render(<><div data-cursor="sparkles"><button type="button">Go</button></div><CustomCursor /></>);
    moveOnto(container.querySelector('button')!);
    const ring = partsOf(container)[1];
    // Inference still finds the button: the action ring, not a crash or a stuck default.
    expect(ring.style.width).toBe('38px'); // 48 at house size 0.80x
    expect(ring.style.height).toBe('38px');
  });
});

describe('CustomCursor preferences', () => {
  it('dot style draws the dot alone', () => {
    localStorage.setItem('mc_cursor_style', 'dot');
    const { container } = render(<CustomCursor />);
    const parts = partsOf(container);
    expect(parts).toHaveLength(1);
    expect(parts[0].style.boxShadow).toContain('var(--bg)');
  });

  it('ring style draws the ring alone', () => {
    localStorage.setItem('mc_cursor_style', 'ring');
    const { container } = render(<CustomCursor />);
    const parts = partsOf(container);
    expect(parts).toHaveLength(1);
    expect(parts[0].style.width).toBe('27px'); // 34 at house size 0.80x
  });

  it('pixel style stands the brand mark where the dot was', () => {
    localStorage.setItem('mc_cursor_style', 'pixel');
    const { container } = render(<CustomCursor />);
    const dot = partsOf(container)[0];
    expect(dot.querySelector('svg')).toBeTruthy();
    expect(dot.style.background).toBe('transparent');
  });

  it('the size dial scales the ring', () => {
    localStorage.setItem('mc_cursor_size', '1.4');
    const { container } = render(<CustomCursor />);
    expect(partsOf(container)[1].style.width).toBe('48px');
  });

  it('the ink colour draws the action ring in ink, not the accent', () => {
    localStorage.setItem('mc_cursor_colour', 'ink');
    const { container } = render(<><div data-cursor="action"><span>go</span></div><CustomCursor /></>);
    moveOnto(container.querySelector('span')!);
    expect(partsOf(container)[1].style.border).toContain('var(--fg)');
  });

  it('labels off silences the word chips', () => {
    localStorage.setItem('mc_cursor_labels', 'off');
    const { container } = render(<><div data-cursor="grab"><span>strip</span></div><CustomCursor /></>);
    moveOnto(container.querySelector('span')!);
    expect(partsOf(container)[1].textContent).not.toContain('DRAG');
  });

  it('answering a pref change re-reads the dials live', () => {
    const { container } = render(<CustomCursor />);
    expect(partsOf(container)).toHaveLength(2);
    localStorage.setItem('mc_cursor_style', 'dot');
    act(() => { window.dispatchEvent(new Event('mc-cursor-pref-change')); });
    expect(partsOf(container)).toHaveLength(1);
  });
});

describe('CustomCursor motion', () => {
  function captureFrames() {
    const box: { frame: FrameRequestCallback | null } = { frame: null };
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { box.frame = cb; return 1; });
    return box;
  }

  it('under reduce motion the ring snaps to the pointer in one frame', () => {
    localStorage.setItem('mc_reduce_motion', 'on');
    const box = captureFrames();
    const { container } = render(<CustomCursor />);
    moveOnto(document.body, 10, 10);
    act(() => { box.frame?.(1000); });
    moveOnto(document.body, 300, 200);
    act(() => { box.frame?.(1016); });
    expect(partsOf(container)[1].style.transform).toContain('translate(300px, 200px)');
  });

  it('with motion allowed the ring is still travelling after one frame', () => {
    const box = captureFrames();
    const { container } = render(<CustomCursor />);
    moveOnto(document.body, 10, 10);
    act(() => { box.frame?.(1000); });
    moveOnto(document.body, 300, 200);
    act(() => { box.frame?.(1016); });
    const transform = partsOf(container)[1].style.transform;
    expect(transform).not.toContain('translate(300px, 200px)');
    const x = Number(/translate\((-?[\d.]+)px/.exec(transform)?.[1]);
    expect(x).toBeGreaterThan(10);
    expect(x).toBeLessThan(150);
  });
});
