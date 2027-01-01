// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { VerticalFadeScroller, EdgeFadeScroller, FadeClamp, clampFadeMask, useClampFade, useEdgeFades, FADE_CLAMP_PX, FADE_EDGE_PX } from './fades';

afterEach(() => {
  cleanup();
  // Remove any metric getters mocked onto the prototype for a test.
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollHeight;
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
});

/** Give every element the given box metrics (jsdom reports 0 for all of them). */
function mockMetrics(metrics: Partial<Record<'scrollHeight' | 'clientHeight' | 'scrollWidth' | 'clientWidth', number>>) {
  for (const [key, value] of Object.entries(metrics)) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value });
  }
}

describe('the house fade kit (suite polish P5)', () => {
  it('keeps the two proven sizes: the tab list edge (36) and DeptWindow tail (20)', () => {
    expect(FADE_EDGE_PX).toBe(36);
    expect(FADE_CLAMP_PX).toBe(20);
  });

  it('clampFadeMask dissolves the tail of the block, in both mask spellings', () => {
    const style = clampFadeMask();
    expect(style.maskImage).toContain('linear-gradient(to bottom');
    expect(style.maskImage).toContain(`calc(100% - ${FADE_CLAMP_PX}px)`);
    expect(style.WebkitMaskImage).toBe(style.maskImage);
    expect(clampFadeMask(48).maskImage).toContain('calc(100% - 48px)');
  });

  it('FadeClamp renders the element it is given, children intact', () => {
    render(<FadeClamp data-testid="clamp">a long note</FadeClamp>);
    const el = screen.getByTestId('clamp');
    expect(el.tagName).toBe('DIV');
    expect(el.textContent).toBe('a long note');
  });

  it('FadeClamp can render as a span (inline clamps keep their element)', () => {
    render(<FadeClamp as="span" data-testid="clamp">hit text</FadeClamp>);
    expect(screen.getByTestId('clamp').tagName).toBe('SPAN');
  });

  it('a block that fits wears no fade — the last line stays solid', () => {
    mockMetrics({ scrollHeight: 40, clientHeight: 100 });
    render(<FadeClamp data-testid="clamp">short</FadeClamp>);
    expect(screen.getByTestId('clamp').style.maskImage).toBe('');
  });

  it('a clipped block dissolves its tail instead of cutting it', () => {
    // jsdom's CSS parser drops mask values whose gradient stops use calc()
    // (it accepts the same gradient with percentage stops), so the applied
    // mask cannot be read back off the element here. The mask string itself
    // is pinned exactly by the clampFadeMask tests above; this test pins the
    // other half of the chain — FadeClamp measures its content and switches
    // to the clipped state (the state that wears the mask) on overflow.
    function Probe() {
      const { ref, clipped } = useClampFade<HTMLDivElement>();
      return <div ref={ref} data-testid="probe" data-clipped={clipped || undefined}>x</div>;
    }
    mockMetrics({ scrollHeight: 300, clientHeight: 100 });
    render(<><FadeClamp data-testid="clamp">overflowing</FadeClamp><Probe /></>);
    expect(screen.getByTestId('clamp').textContent).toBe('overflowing');
    expect(screen.getByTestId('probe').dataset.clipped).toBe('true');
  });

  it('useClampFade reports clipped only when content is taller than the cap', () => {
    function Probe() {
      const { ref, clipped } = useClampFade<HTMLDivElement>();
      return <div ref={ref} data-testid="probe" data-clipped={clipped || undefined}>x</div>;
    }
    mockMetrics({ scrollHeight: 90, clientHeight: 100 });
    render(<Probe />);
    expect(screen.getByTestId('probe').dataset.clipped).toBeUndefined();
    cleanup();
    mockMetrics({ scrollHeight: 101, clientHeight: 100 });
    render(<Probe />);
    // 101 > 100 + 1 is false: the 1px slack absorbs fractional metrics.
    expect(screen.getByTestId('probe').dataset.clipped).toBeUndefined();
    cleanup();
    mockMetrics({ scrollHeight: 300, clientHeight: 100 });
    render(<Probe />);
    expect(screen.getByTestId('probe').dataset.clipped).toBe('true');
  });

  it('useEdgeFades: a scroller at its start hides content only on the right', () => {
    function Probe() {
      const { ref, left, right } = useEdgeFades<HTMLDivElement>();
      return <div ref={ref} data-testid="probe" data-left={left || undefined} data-right={right || undefined} />;
    }
    mockMetrics({ scrollWidth: 700, clientWidth: 300 });
    render(<Probe />);
    const el = screen.getByTestId('probe');
    expect(el.dataset.left).toBeUndefined();
    expect(el.dataset.right).toBe('true');
  });

  it('useEdgeFades: a scroller that mounts late still gets its fade (the second tab row)', () => {
    function Probe({ show }: { show: boolean }) {
      const { ref, right } = useEdgeFades<HTMLDivElement>();
      return show ? <div ref={ref} data-testid="probe" data-right={right || undefined} /> : null;
    }
    mockMetrics({ scrollWidth: 700, clientWidth: 300 });
    const { rerender } = render(<Probe show={false} />);
    rerender(<Probe show />);
    expect(screen.getByTestId('probe').dataset.right).toBe('true');
  });

  it('EdgeFadeScroller wears the house fade and names the hidden side', () => {
    mockMetrics({ scrollWidth: 700, clientWidth: 300 });
    render(<EdgeFadeScroller data-testid="row" role="tablist" aria-label="Parts"><span>a</span></EdgeFadeScroller>);
    const el = screen.getByTestId('row');
    expect(el.className).toContain('mc-edge-fade');
    expect(el.dataset.moreRight).toBe('true');
    expect(el.dataset.moreLeft).toBeUndefined();
  });

  it('useEdgeFades: a scroller that fits hides nothing on either side', () => {
    function Probe() {
      const { ref, left, right } = useEdgeFades<HTMLDivElement>();
      return <div ref={ref} data-testid="probe" data-left={left || undefined} data-right={right || undefined} />;
    }
    mockMetrics({ scrollWidth: 300, clientWidth: 300 });
    render(<Probe />);
    const el = screen.getByTestId('probe');
    expect(el.dataset.left).toBeUndefined();
    expect(el.dataset.right).toBeUndefined();
  });
});

describe('VerticalFadeScroller', () => {
  it('caps the list and scrolls inside itself, with no mask when the list fits', () => {
    // jsdom drops calc() masks, so only the fitting case can be read back; the fade itself was looked at in a browser.
    mockMetrics({ scrollHeight: 200, clientHeight: 300 });
    render(<VerticalFadeScroller aria-label="list" maxHeight="40dvh"><p>x</p></VerticalFadeScroller>);
    const el = screen.getByLabelText('list');
    expect(el.style.overflowY).toBe('auto');
    expect(el.style.maxHeight).toBe('40dvh');
    expect(el.style.maskImage).toBeFalsy();
  });
});
