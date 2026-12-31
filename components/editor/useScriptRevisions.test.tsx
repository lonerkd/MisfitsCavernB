// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ fetchRevisionsDB: vi.fn(), getRevisions: vi.fn() }));
vi.mock('@/lib/scriptos/revisions', () => ({ fetchRevisionsDB: mocks.fetchRevisionsDB, getRevisions: mocks.getRevisions }));

import { useScriptRevisions } from './useScriptRevisions';

const toast = vi.fn();

beforeEach(() => { vi.clearAllMocks(); });

describe('useScriptRevisions', () => {
  it('reads the server copies when it has some, and says which script they are for', async () => {
    mocks.fetchRevisionsDB.mockResolvedValue([{ id: 'r1' }]);
    mocks.getRevisions.mockResolvedValue([{ id: 'local' }]);
    const { result } = renderHook(() => useScriptRevisions({ currentScript: { id: 's1' }, toast }));
    await waitFor(() => expect(result.current.revisionsFor).toBe('s1'));
    expect(result.current.revisions).toEqual([{ id: 'r1' }]);
    expect(mocks.getRevisions).not.toHaveBeenCalled();
  });

  it('falls back to this device’s copies when the server has none', async () => {
    mocks.fetchRevisionsDB.mockResolvedValue([]);
    mocks.getRevisions.mockResolvedValue([{ id: 'local' }]);
    const { result } = renderHook(() => useScriptRevisions({ currentScript: { id: 's1' }, toast }));
    await waitFor(() => expect(result.current.revisions).toEqual([{ id: 'local' }]));
    expect(toast).not.toHaveBeenCalled();
  });

  it('says so and falls back when the fetch fails', async () => {
    mocks.fetchRevisionsDB.mockRejectedValue(new Error('down'));
    mocks.getRevisions.mockResolvedValue([{ id: 'local' }]);
    const { result } = renderHook(() => useScriptRevisions({ currentScript: { id: 's1' }, toast }));
    await waitFor(() => expect(result.current.revisions).toEqual([{ id: 'local' }]));
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('Could not load the saved versions'), 'error');
  });

  it('reads nothing without an open script', () => {
    renderHook(() => useScriptRevisions({ currentScript: null, toast }));
    expect(mocks.fetchRevisionsDB).not.toHaveBeenCalled();
  });
});
