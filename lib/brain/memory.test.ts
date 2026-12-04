// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ProjectNeed } from './needs';
import { recommend } from './rank';

const store = vi.hoisted(() => ({
  rows: [] as Array<{ need_id: string; decision: string; reason: string | null; created_at: string; updated_at: string }>,
  record: vi.fn(),
  clear: vi.fn(),
  failNext: false,
}));

vi.mock('../supabase/brain-decisions', () => ({
  listMyBrainDecisions: async () => {
    if (store.failNext) { store.failNext = false; throw new Error('offline'); }
    return store.rows;
  },
  recordBrainDecision: (...args: unknown[]) => store.record(...args),
  clearBrainDecision: (...args: unknown[]) => store.clear(...args),
}));

import { decisionForNeed, dismissedNeedIds, useBrainMemory, type BrainDecision } from './memory';

afterEach(() => { cleanup(); vi.clearAllMocks(); store.rows = []; store.failNext = false; });

const decision = (patch: Partial<BrainDecision> & { need_id: string }): BrainDecision => ({
  decision: 'dismissed', reason: null,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
  ...patch,
});

const need = (id: string): ProjectNeed => ({
  id, domain: 'scenes', label: 'Cast', detail: `Fix ${id}`, capability: null, unblocks: 1, count: 1,
  place: { kind: 'studio', tab: 'production', view: 'crew' },
});

describe('the derivations', () => {
  it('only dismissals enter the set recommend() consumes — approvals and deferrals do not hide a need', () => {
    const rows = [
      decision({ need_id: 'a', decision: 'dismissed' }),
      decision({ need_id: 'b', decision: 'approved' }),
      decision({ need_id: 'c', decision: 'deferred' }),
    ];
    expect(dismissedNeedIds(rows)).toEqual(new Set(['a']));
  });

  it('decisionForNeed explains a silence: what was decided, and when', () => {
    const rows = [decision({ need_id: 'a', decision: 'deferred', reason: 'After the location scout' })];
    expect(decisionForNeed(rows, 'a')?.reason).toBe('After the location scout');
    expect(decisionForNeed(rows, 'zzz')).toBeNull();
  });
});

describe('per-user memory, at the ranking (the layer’s promise)', () => {
  const needs = [need('scenes:cast'), need('scenes:shots')];
  const viewer = { capabilities: new Set<string>(), isOwner: true };

  it('my persisted dismissal removes the need from my recommendations — and only from mine', () => {
    // Two people, two logs, read back from the store: Sam dismissed the cast need, Jordan decided nothing.
    const samsLog = [decision({ need_id: 'scenes:cast' })];
    const jordansLog: BrainDecision[] = [];

    const forSam = recommend(needs, viewer, { dismissed: dismissedNeedIds(samsLog) });
    expect(forSam.items.map((n) => n.id)).toEqual(['scenes:shots']);

    const forJordan = recommend(needs, viewer, { dismissed: dismissedNeedIds(jordansLog) });
    expect(forJordan.items.map((n) => n.id)).toEqual(['scenes:cast', 'scenes:shots']);
  });

  it('dismissing everything I can act on is quiet, not an error', () => {
    const log = [decision({ need_id: 'scenes:cast' }), decision({ need_id: 'scenes:shots' })];
    expect(recommend(needs, viewer, { dismissed: dismissedNeedIds(log) }).quiet).toBe(true);
  });
});

describe('useBrainMemory', () => {
  it('loads my log and derives the dismissed set from it', async () => {
    store.rows = [decision({ need_id: 'scenes:cast' }), decision({ need_id: 'budget:approve', decision: 'deferred' })];
    const { result } = renderHook(() => useBrainMemory('p1', 'me'));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.decisions).toHaveLength(2);
    expect(result.current.dismissed).toEqual(new Set(['scenes:cast']));
  });

  it('a failed load reads as no decisions — never as someone else’s, never a crash', async () => {
    store.failNext = true;
    const { result } = renderHook(() => useBrainMemory('p1', 'me'));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.decisions).toEqual([]);
    expect(result.current.dismissed.size).toBe(0);
  });

  it('dismiss writes through to the store and hides the need at once', async () => {
    store.record.mockResolvedValue(undefined);
    const { result } = renderHook(() => useBrainMemory('p1', 'me'));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await act(async () => { await result.current.dismiss('scenes:cast'); });
    expect(store.record).toHaveBeenCalledWith('p1', 'scenes:cast', 'me', 'dismissed', undefined);
    expect(result.current.dismissed).toEqual(new Set(['scenes:cast']));
  });

  it('a failed dismissal rolls back and throws — the need stays, and the caller can say so', async () => {
    store.record.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useBrainMemory('p1', 'me'));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await expect(act(async () => { await result.current.dismiss('scenes:cast'); })).rejects.toThrow('offline');
    expect(result.current.dismissed.size).toBe(0);
  });

  it('clear takes the call back — in the store and in the set', async () => {
    store.rows = [decision({ need_id: 'scenes:cast' })];
    store.clear.mockResolvedValue(undefined);
    const { result } = renderHook(() => useBrainMemory('p1', 'me'));
    await waitFor(() => expect(result.current.dismissed).toEqual(new Set(['scenes:cast'])));
    await act(async () => { await result.current.clear('scenes:cast'); });
    expect(store.clear).toHaveBeenCalledWith('p1', 'scenes:cast', 'me');
    expect(result.current.dismissed.size).toBe(0);
    expect(result.current.decisions).toEqual([]);
  });

  it('no person, no memory: nothing loads and nothing writes', async () => {
    const { result } = renderHook(() => useBrainMemory('p1', null));
    await act(async () => { await result.current.dismiss('scenes:cast'); });
    expect(result.current.loaded).toBe(false);
    expect(store.record).not.toHaveBeenCalled();
  });
});
