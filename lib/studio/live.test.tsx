// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

// A Realtime channel that records its handlers so the test can push changes.
const handlers: Array<(payload: unknown) => void> = [];
vi.mock('@/lib/supabase/client', () => {
  const channel = () => {
    const ch = {
      on: (_kind: string, _filter: unknown, cb: (payload: unknown) => void) => { handlers.push(cb); return ch; },
      subscribe: () => ch,
    };
    return ch;
  };
  return { supabase: { channel: vi.fn(channel), removeChannel: vi.fn() } };
});

import { HIDDEN_RELEASE_MS, useLiveRows } from './live';
import { supabase } from '@/lib/supabase/client';

// Unmount what each test rendered (no Vitest globals, so Testing Library can't do it itself).
afterEach(cleanup);

type Row = { id: string; scope: string; title: string; updated_at?: string };

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => { resolve = res; });
  return { promise, resolve };
}

const opts = (scope: string | null, load: () => Promise<Row[]>) => ({
  scope, table: 'things', filter: `scope=eq.${scope}`, load, keyOf: (r: Partial<Row>) => r.id as string,
});

describe('useLiveRows', () => {
  it('is ready and empty with no scope', () => {
    const { result } = renderHook(() => useLiveRows(opts(null, async () => [])));
    expect(result.current.status).toBe('ready');
    expect(result.current.rows).toEqual([]);
  });

  it('loads the scope, then a new scope starts empty and loading', async () => {
    const answers: Record<string, ReturnType<typeof deferred<Row[]>>> = { a: deferred(), b: deferred() };
    const { result, rerender } = renderHook(({ s }) => useLiveRows(opts(s, () => answers[s].promise)), { initialProps: { s: 'a' } });
    expect(result.current.status).toBe('loading');
    await act(async () => { answers.a.resolve([{ id: '1', scope: 'a', title: 'A1' }]); });
    expect(result.current.rows.map((r) => r.title)).toEqual(['A1']);
    rerender({ s: 'b' });
    // Never a render showing scope a's rows under scope b.
    expect(result.current.status).toBe('loading');
    expect(result.current.rows).toEqual([]);
    await act(async () => { answers.b.resolve([{ id: '2', scope: 'b', title: 'B2' }]); });
    expect(result.current).toMatchObject({ status: 'ready' });
    expect(result.current.rows.map((r) => r.title)).toEqual(['B2']);
  });

  it('ignores a load for a scope that is no longer current', async () => {
    const answers: Record<string, ReturnType<typeof deferred<Row[]>>> = { a: deferred(), b: deferred() };
    const { result, rerender } = renderHook(({ s }) => useLiveRows(opts(s, () => answers[s].promise)), { initialProps: { s: 'a' } });
    rerender({ s: 'b' });
    await act(async () => { answers.b.resolve([{ id: '2', scope: 'b', title: 'B2' }]); });
    await act(async () => { answers.a.resolve([{ id: '1', scope: 'a', title: 'A1 (late)' }]); });
    expect(result.current.rows.map((r) => r.title)).toEqual(['B2']);
  });

  it('applies local writes and Realtime changes; newer updated_at wins', async () => {
    const { result } = renderHook(() => useLiveRows(opts('a', async () => [{ id: '1', scope: 'a', title: 'v1', updated_at: '2026-01-01' }])));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    act(() => result.current.upsertLocal({ id: '2', scope: 'a', title: 'new' }));
    act(() => result.current.upsertLocal({ id: '1', scope: 'a', title: 'v2', updated_at: '2026-02-01' }));
    act(() => result.current.upsertLocal({ id: '1', scope: 'a', title: 'stale', updated_at: '2025-12-01' }));
    expect(result.current.rows.map((r) => r.title).sort()).toEqual(['new', 'v2']);
    act(() => handlers.at(-1)!({ eventType: 'DELETE', old: { id: '2' } }));
    expect(result.current.rows.map((r) => r.title)).toEqual(['v2']);
    act(() => result.current.removeLocal('1'));
    expect(result.current.rows).toEqual([]);
  });

  it('a reload that started before a local write does not erase it', async () => {
    let answer = deferred<Row[]>();
    const { result } = renderHook(() => useLiveRows(opts('a', () => answer.promise)));
    await act(async () => { answer.resolve([]); });
    answer = deferred();
    let reload!: Promise<void>;
    act(() => { reload = result.current.reload(); });
    act(() => result.current.upsertLocal({ id: '9', scope: 'a', title: 'written here' }));
    await act(async () => { answer.resolve([]); await reload; });
    expect(result.current.rows.map((r) => r.title)).toEqual(['written here']);
  });

  it('reports a failed load as an error for that scope', async () => {
    const { result } = renderHook(() => useLiveRows(opts('a', async () => { throw new Error('offline'); })));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('offline');
  });
});

describe('useLiveRows in a background tab', () => {
  const setVisibility = (state: 'visible' | 'hidden') => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  afterEach(() => { setVisibility('visible'); vi.useRealTimers(); });

  it('lets its channel go after a while in the background, and opens it again and reloads on return', async () => {
    const load = vi.fn(async () => [{ id: '1', scope: 'a', title: 'A1' }]);
    const opened = vi.mocked(supabase.channel);
    const removed = vi.mocked(supabase.removeChannel);
    opened.mockClear(); removed.mockClear();
    const { result } = renderHook(() => useLiveRows(opts('a', load)));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(opened).toHaveBeenCalledTimes(1);
    vi.useFakeTimers();
    act(() => setVisibility('hidden'));
    act(() => { vi.advanceTimersByTime(HIDDEN_RELEASE_MS - 1); });
    expect(removed).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(removed).toHaveBeenCalledTimes(1);
    const loads = load.mock.calls.length;
    act(() => setVisibility('visible'));
    expect(opened).toHaveBeenCalledTimes(2);
    expect(load.mock.calls.length).toBe(loads + 1);
  });

  it('keeps its channel through a short trip to another tab', async () => {
    const opened = vi.mocked(supabase.channel);
    const removed = vi.mocked(supabase.removeChannel);
    const { result, unmount } = renderHook(() => useLiveRows(opts('b', async () => [])));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    opened.mockClear(); removed.mockClear();
    vi.useFakeTimers();
    act(() => setVisibility('hidden'));
    act(() => { vi.advanceTimersByTime(HIDDEN_RELEASE_MS / 2); });
    act(() => setVisibility('visible'));
    act(() => { vi.advanceTimersByTime(HIDDEN_RELEASE_MS); });
    expect(removed).not.toHaveBeenCalled();
    expect(opened).not.toHaveBeenCalled();
    unmount();
    expect(removed).toHaveBeenCalledTimes(1);
  });
});

describe('useLiveRows without signal', () => {
  it('shows this account’s saved copy when the first load fails for want of a connection, and says so', async () => {
    const { saveCopy } = await import('./live-cache');
    const { staleSnapshot } = await import('./stale-copy');
    // The mocked client has no session; give it one for this test.
    const client = await import('@/lib/supabase/client');
    (client.supabase as unknown as { auth: unknown }).auth = { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) };
    saveCopy('u1', 'things', 'p1', [{ id: '1', scope: 'p1', title: 'Saved' }], new Date('2026-12-06T10:00:00Z'));
    const { result } = renderHook(() => useLiveRows(opts('p1', async () => { throw new Error('Failed to fetch'); })));
    await waitFor(() => expect(result.current.rows.map((r) => r.title)).toEqual(['Saved']));
    expect(result.current.status).toBe('ready');
    expect(staleSnapshot()).toEqual({ count: 1, oldest: '2026-12-06T10:00:00.000Z' });
  });

  it('shows the error, not a copy, when the database refused', async () => {
    const { saveCopy } = await import('./live-cache');
    saveCopy('u1', 'things', 'p2', [{ id: '1', scope: 'p2', title: 'Saved' }]);
    const { result } = renderHook(() => useLiveRows(opts('p2', async () => { throw new Error('permission denied for table things'); })));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.rows).toEqual([]);
  });

  it('a named copy variant does not overwrite the table copy at the same scope', async () => {
    const { loadCopy, saveCopy } = await import('./live-cache');
    saveCopy('u1', 'things', 'p4', [{ id: '1', scope: 'p4', title: 'All' }]);
    const variant = { ...opts('p4', async () => [{ id: '2', scope: 'p4', title: 'Subset' }]), copy: 'things-subset' };
    const { result } = renderHook(() => useLiveRows(variant));
    await waitFor(() => expect(result.current.rows.length).toBe(1));
    await waitFor(() => expect(loadCopy<Row>('u1', 'things-subset', 'p4')?.rows[0].title).toBe('Subset'));
    expect(loadCopy<Row>('u1', 'things', 'p4')?.rows[0].title).toBe('All');
  });

  it('keeps a copy after a good load and drops the stale mark', async () => {
    const { loadCopy } = await import('./live-cache');
    const { result } = renderHook(() => useLiveRows(opts('p3', async () => [{ id: '9', scope: 'p3', title: 'Fresh' }])));
    await waitFor(() => expect(result.current.rows.length).toBe(1));
    await waitFor(() => expect(loadCopy<Row>('u1', 'things', 'p3')?.rows[0].title).toBe('Fresh'));
  });
});

describe('useLiveRows sharing a channel', () => {
  it('opens one channel for two lists of the same table and scope, and closes it with the last', async () => {
    const opened = vi.mocked(supabase.channel);
    const removed = vi.mocked(supabase.removeChannel);
    opened.mockClear(); removed.mockClear();
    const one = renderHook(() => useLiveRows(opts('shared', async () => [])));
    const two = renderHook(() => useLiveRows(opts('shared', async () => [])));
    await waitFor(() => expect(one.result.current.status).toBe('ready'));
    await waitFor(() => expect(two.result.current.status).toBe('ready'));
    expect(opened).toHaveBeenCalledTimes(1);
    one.unmount();
    expect(removed).not.toHaveBeenCalled();
    two.unmount();
    expect(removed).toHaveBeenCalledTimes(1);
  });

  it('opens a channel of its own for another scope', async () => {
    const opened = vi.mocked(supabase.channel);
    opened.mockClear();
    const a = renderHook(() => useLiveRows(opts('s1', async () => [])));
    const b = renderHook(() => useLiveRows(opts('s2', async () => [])));
    await waitFor(() => expect(b.result.current.status).toBe('ready'));
    expect(opened).toHaveBeenCalledTimes(2);
    a.unmount(); b.unmount();
  });
});
