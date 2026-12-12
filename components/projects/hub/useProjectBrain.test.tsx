// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';

const t = vi.hoisted(() => ({ fetchBrainInput: vi.fn() }));

vi.mock('@/lib/brain/assemble', () => ({ fetchBrainInput: t.fetchBrainInput }));
vi.mock('@/lib/brain/memory', () => ({
  useBrainMemory: () => ({ dismissed: new Set<string>(), decisions: [], dismiss: vi.fn(), clear: vi.fn() }),
}));
vi.mock('@/lib/guides/useGuidance', () => ({ useGuidance: () => ({ state: 'on' }) }));
vi.mock('@/lib/os', () => ({ useCurrentUser: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/roles/capabilities', () => ({ useMyCapabilities: () => ({ loading: false, caps: [] }) }));

import { EXTRAS_WAIT_MS, useProjectBrain } from './useProjectBrain';

afterEach(() => { cleanup(); vi.useRealTimers(); t.fetchBrainInput.mockReset(); });

describe('useProjectBrain', () => {
  it('reads once its extras are in, not once before and again after', async () => {
    t.fetchBrainInput.mockResolvedValue(null);
    const { rerender } = renderHook(
      ({ ready, key }: { ready: boolean; key: string }) => useProjectBrain('p1', { isOwner: true, ready, extrasKey: key }),
      { initialProps: { ready: false, key: 'loading|noguide' } },
    );
    await act(async () => { await Promise.resolve(); });
    expect(t.fetchBrainInput).not.toHaveBeenCalled();
    rerender({ ready: true, key: 'ready|3/9' });
    await act(async () => { await Promise.resolve(); });
    expect(t.fetchBrainInput).toHaveBeenCalledTimes(1);
  });

  it('reads anyway when the extras never arrive', async () => {
    vi.useFakeTimers();
    t.fetchBrainInput.mockResolvedValue(null);
    renderHook(() => useProjectBrain('p1', { isOwner: true, ready: false }));
    expect(t.fetchBrainInput).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(EXTRAS_WAIT_MS); });
    expect(t.fetchBrainInput).toHaveBeenCalledTimes(1);
  });

  it('reads at once when nothing is pending', async () => {
    t.fetchBrainInput.mockResolvedValue(null);
    renderHook(() => useProjectBrain('p1', { isOwner: true }));
    await act(async () => { await Promise.resolve(); });
    expect(t.fetchBrainInput).toHaveBeenCalledTimes(1);
  });
});
