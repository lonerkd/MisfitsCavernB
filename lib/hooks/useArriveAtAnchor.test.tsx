// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useArriveAtAnchor } from './useArriveAtAnchor';

function Part({ ready }: { ready: boolean }) {
  useArriveAtAnchor('call-sheets', ready);
  return <div id="call-sheets" />;
}

function Part2() { useArriveAtAnchor('late', true); return null; }

describe('useArriveAtAnchor', () => {
  afterEach(() => { cleanup(); window.location.hash = ''; vi.restoreAllMocks(); });

  it('scrolls to its part once the data is ready, and only once', async () => {
    window.location.hash = '#call-sheets';
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const { rerender } = render(<Part ready={false} />);
    expect(scroll).not.toHaveBeenCalled();
    rerender(<Part ready />);
    rerender(<Part ready />);
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('opens a collapsed section around its part before scrolling', () => {
    window.location.hash = '#call-sheets';
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    Element.prototype.scrollIntoView = vi.fn();
    function Inside() { useArriveAtAnchor('call-sheets', true); return <details data-testid="d"><summary>More</summary><div id="call-sheets" /></details>; }
    const { getByTestId } = render(<Inside />);
    expect((getByTestId('d') as HTMLDetailsElement).open).toBe(true);
    expect(document.activeElement?.id).toBe('call-sheets');
  });

  it('waits for a part that draws after its data is ready', () => {
    window.location.hash = '#late';
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { frames.push(cb); return frames.length; });
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<Part2 />);
    frames.splice(0).forEach((f) => f(0));
    expect(scroll).not.toHaveBeenCalled();
    const el = document.createElement('div'); el.id = 'late'; document.body.appendChild(el);
    frames.splice(0).forEach((f) => f(0));
    expect(scroll).toHaveBeenCalledTimes(1);
    el.remove();
  });

  it('stays put when the link names another part', () => {
    window.location.hash = '#casting-board';
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<Part ready />);
    expect(scroll).not.toHaveBeenCalled();
  });
});
