// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ listScriptChoices: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/scriptos/storage', () => ({ listScriptChoices: mocks.listScriptChoices }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));

import { useScriptChoices } from './useScriptChoices';

const base = { projectId: 'p1', openScriptId: 's1', openScriptTitle: 'First' };

beforeEach(() => { vi.clearAllMocks(); });

describe('useScriptChoices', () => {
  it('lists the project\'s screenplays (titles only, through the storage read)', async () => {
    mocks.listScriptChoices.mockResolvedValue([{ id: 's1', title: 'First' }, { id: 's2', title: 'Second' }]);
    const { result } = renderHook(() => useScriptChoices(base));
    await waitFor(() => expect(result.current.scriptChoices.map((c) => c.title)).toEqual(['First', 'Second']));
    expect(mocks.listScriptChoices).toHaveBeenCalledWith('p1');
  });

  it('relists when the open script\'s title changes (a rename refreshes the picker label)', async () => {
    mocks.listScriptChoices.mockResolvedValue([]);
    const { rerender } = renderHook((p: typeof base) => useScriptChoices(p), { initialProps: base });
    await waitFor(() => expect(mocks.listScriptChoices).toHaveBeenCalledTimes(1));
    rerender({ ...base, openScriptTitle: 'Renamed' });
    await waitFor(() => expect(mocks.listScriptChoices).toHaveBeenCalledTimes(2));
  });

  it('a slow answer for the previous project never overwrites the current list', async () => {
    let resolveFirst: (v: unknown[]) => void = () => {};
    mocks.listScriptChoices
      .mockImplementationOnce(() => new Promise((res) => { resolveFirst = res; }))
      .mockResolvedValue([{ id: 's2', title: 'New project script' }]);
    const { result, rerender } = renderHook((p: typeof base) => useScriptChoices(p), { initialProps: base });
    rerender({ ...base, projectId: 'p2', openScriptId: 's2' });
    await waitFor(() => expect(result.current.scriptChoices.map((c) => c.title)).toEqual(['New project script']));
    resolveFirst([{ id: 's1', title: 'Stale' }]);
    await waitFor(() => expect(result.current.scriptChoices.map((c) => c.title)).toEqual(['New project script']));
  });

  it('says so and clears the list when the read rejects, instead of an unhandled rejection', async () => {
    mocks.listScriptChoices.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useScriptChoices(base));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith('Could not load the screenplay list. Try again.', 'error'));
    expect(result.current.scriptChoices).toEqual([]);
  });

  it('still asks storage with no project (personal scripts live there)', async () => {
    mocks.listScriptChoices.mockResolvedValue([]);
    renderHook(() => useScriptChoices({ projectId: undefined, openScriptId: undefined, openScriptTitle: undefined }));
    await waitFor(() => expect(mocks.listScriptChoices).toHaveBeenCalledWith(undefined));
  });
});
