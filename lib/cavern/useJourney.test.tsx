// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ load: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/os/hooks', () => ({ useProject: () => ({ activeProject: { id: 'p1' } }) }));
vi.mock('@/lib/supabase/audio', () => ({
  listProjectScripts: () => Promise.resolve([{ id: 'a', title: 'Draft' }, { id: 'b', title: null }]),
  loadScriptForTimeline: h.load,
}));
vi.mock('@/lib/studio/reading-context', () => ({ loadReadingContext: () => Promise.resolve({}) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: h.toast }) }));
import { useJourney } from './useJourney';

afterEach(() => { cleanup(); vi.clearAllMocks(); window.localStorage.clear(); });

describe('useJourney', () => {
  it('follows the first script, then the chosen one, and remembers it', async () => {
    h.load.mockResolvedValue({ content: null, scenes: [] });
    const first = renderHook(() => useJourney());
    await waitFor(() => expect(first.result.current.status).toBe('no-scenes'));
    expect(first.result.current.scripts).toEqual([{ id: 'a', title: 'Draft' }, { id: 'b', title: 'Untitled script' }]);
    expect(h.load).toHaveBeenLastCalledWith('a');
    act(() => first.result.current.chooseScript('b'));
    await waitFor(() => expect(first.result.current.status).toBe('no-scenes'));
    expect(h.load).toHaveBeenLastCalledWith('b');
    expect(first.result.current.scriptId).toBe('b');
    first.unmount();
    h.load.mockClear();
    const again = renderHook(() => useJourney());
    await waitFor(() => expect(again.result.current.scriptId).toBe('b'));
    expect(h.load).toHaveBeenCalledWith('b');
  });
  it('says so when a script cannot be read, and keeps the chooser', async () => {
    h.load.mockRejectedValue(new Error('no'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useJourney());
    await waitFor(() => expect(result.current.status).toBe('failed'));
    expect(result.current.scripts).toHaveLength(2);
    expect(h.toast).toHaveBeenCalledWith(expect.stringContaining('could not read'), 'error');
  });
});
