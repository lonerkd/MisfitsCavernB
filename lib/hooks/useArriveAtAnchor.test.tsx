// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useArriveAtAnchor } from './useArriveAtAnchor';

function Part({ ready }: { ready: boolean }) {
  useArriveAtAnchor('call-sheets', ready);
  return <div id="call-sheets" />;
}

describe('useArriveAtAnchor', () => {
  afterEach(() => { window.location.hash = ''; vi.restoreAllMocks(); });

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

  it('stays put when the link names another part', () => {
    window.location.hash = '#casting-board';
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<Part ready />);
    expect(scroll).not.toHaveBeenCalled();
  });
});
