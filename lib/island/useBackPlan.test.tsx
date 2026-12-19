// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { followBack, useBackPlan } from './useBackPlan';
import type { MouseEvent } from 'react';

// jsdom has no Navigation API, so this is the fallback a browser without one takes.
describe('useBackPlan without the Navigation API', () => {
  const visit = (path: string) => window.history.pushState(null, '', path);

  it('returns to the page before, stepping over the page\'s own query-only entries, and not after a browser back', () => {
    visit('/projects/1');
    const { result, rerender } = renderHook(({ p }) => useBackPlan(p), { initialProps: { p: '/projects/1' } });
    expect(result.current).toEqual({ kind: 'parent' }); // a fresh load: nothing earlier is known

    visit('/studio');
    rerender({ p: '/studio' });
    expect(result.current).toEqual({ kind: 'history', steps: 1, path: '/projects/1' });

    visit('/studio?tab=library'); visit('/studio?tab=money');
    rerender({ p: '/studio' }); // a query-only change re-reads nothing by itself; a popstate or the next page does
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(result.current).toEqual({ kind: 'parent' }); // after a browser back the landing spot is not known

    visit('/lounge');
    rerender({ p: '/lounge' });
    expect(result.current).toEqual({ kind: 'parent' }); // the step that led here came after a browser move
    visit('/editor');
    rerender({ p: '/editor' });
    expect(result.current).toEqual({ kind: 'history', steps: 1, path: '/lounge' });
  });

  it('goes back in the history for a plain click and leaves a modified click alone', () => {
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {});
    const click = (over: Partial<MouseEvent> = {}) => ({ metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, button: 0, preventDefault: vi.fn(), ...over }) as unknown as MouseEvent;
    const plain = click();
    followBack(plain, { kind: 'history', steps: 3, path: '/projects/1' });
    expect(go).toHaveBeenCalledWith(-3);
    expect(plain.preventDefault).toHaveBeenCalled();
    go.mockClear();
    const meta = click({ metaKey: true });
    followBack(meta, { kind: 'history', steps: 1, path: '/projects/1' });
    expect(go).not.toHaveBeenCalled();
    const parent = click();
    followBack(parent, { kind: 'parent' });
    expect(go).not.toHaveBeenCalled();
    expect(parent.preventDefault).not.toHaveBeenCalled(); // the link's href, the parent, is followed
    go.mockRestore();
  });
});
