// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useStoryChoice } from './useStoryChoice';

const api = vi.hoisted(() => ({ getInterview: vi.fn(), saveStructure: vi.fn() }));
vi.mock('@/lib/supabase/story', () => api);
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));

beforeEach(() => { api.getInterview.mockReset(); api.saveStructure.mockReset(); });

describe('useStoryChoice', () => {
  it('reads the stored choice, and a pick is saved', async () => {
    api.getInterview.mockResolvedValue({ structureId: 'five-act', answers: { premise: 'x' } });
    api.saveStructure.mockResolvedValue(undefined);
    const { result } = renderHook(() => useStoryChoice('p1'));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.shown).toBe('five-act');
    expect(result.current.answered).toBe(true);
    await act(() => result.current.choose('beat-sheet'));
    expect(api.saveStructure).toHaveBeenCalledWith('p1', 'beat-sheet');
    expect(result.current.stored).toBe('beat-sheet');
    expect(result.current.unsaved).toBe(false);
  });

  it('keeps a refused pick on screen and says it is not saved', async () => {
    api.getInterview.mockResolvedValue(null);
    api.saveStructure.mockRejectedValue(new Error('denied'));
    const { result } = renderHook(() => useStoryChoice('p1'));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await act(async () => { await expect(result.current.choose('three-act')).rejects.toThrow('denied'); });
    expect(result.current.shown).toBe('three-act');
    expect(result.current.stored).toBeNull();
    expect(result.current.unsaved).toBe(true);
  });

  it('never shows one project the choice of another', async () => {
    api.getInterview.mockImplementation(async (id: string) => (id === 'p1' ? { structureId: 'five-act', answers: {} } : null));
    const { result, rerender } = renderHook(({ id }) => useStoryChoice(id), { initialProps: { id: 'p1' } });
    await waitFor(() => expect(result.current.shown).toBe('five-act'));
    rerender({ id: 'p2' });
    expect(result.current.shown).toBeNull();
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.shown).toBeNull();
  });

  it('says when the read fails, and reads again on retry', async () => {
    api.getInterview.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ structureId: 'five-act', answers: {} });
    const { result } = renderHook(() => useStoryChoice('p1'));
    await waitFor(() => expect(result.current.error).toBe('offline'));
    expect(result.current.loaded).toBe(false);
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('Could not load'), 'error');
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.shown).toBe('five-act'));
    expect(result.current.error).toBeNull();
  });

  it('ignores a save that finishes after a switch of project', async () => {
    api.getInterview.mockImplementation(async (id: string) => ({ structureId: id === 'p1' ? 'five-act' : 'beat-sheet', answers: {} }));
    let finish = () => {};
    api.saveStructure.mockReturnValue(new Promise<void>((r) => { finish = r; }));
    const { result, rerender } = renderHook(({ id }) => useStoryChoice(id), { initialProps: { id: 'p1' } });
    await waitFor(() => expect(result.current.loaded).toBe(true));
    const oldChoose = result.current.choose;
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = oldChoose('story-circle'); });
    rerender({ id: 'p2' });
    await waitFor(() => expect(result.current.shown).toBe('beat-sheet'));
    await act(async () => { finish(); await pending; });
    expect(result.current.loaded).toBe(true);
    expect(result.current.shown).toBe('beat-sheet');
  });
});
