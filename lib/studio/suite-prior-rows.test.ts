// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';

const rows = vi.fn();
const sb = vi.hoisted(() => ({ supabase: {} as Record<string, unknown> }));
vi.mock('@/lib/supabase/client', () => sb);
vi.mock('./api', async (original) => {
  const real = await original<typeof import('./api')>();
  return { ...real, createStudioApi: () => ({ listSuitePriorRows: (...a: unknown[]) => rows(...a) }) };
});
import { SUITE_PRIOR_LIVE_MS, SUITE_PRIOR_RETRY_MS, useSuitePriors } from './index';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });

const full = { elements: [{ name: 'Briefcase', category_key: 'props', category_label: 'Props' }], failed: [] as string[] };
const part = { elements: [], failed: ['breakdown'] };
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('useSuitePriors with a part that fails', () => {
  it('holds a partial reading back and retries until it is whole', async () => {
    vi.useFakeTimers();
    rows.mockResolvedValueOnce(part).mockResolvedValue(full);
    const { result } = renderHook(() => useSuitePriors('p1', 's1'));
    await wait(0);
    expect(result.current.priors).toBeNull();
    await wait(SUITE_PRIOR_RETRY_MS[0]);
    expect(result.current.priors?.things).toHaveLength(1);
    expect(result.current.failed).toBe('');
  });

  it('names the part once the retries run out, and keeps an earlier whole reading', async () => {
    vi.useFakeTimers();
    rows.mockResolvedValueOnce(full).mockResolvedValue(part);
    const { result } = renderHook(() => useSuitePriors('p1', 's1'));
    await wait(0);
    act(() => result.current.reload());
    for (const ms of SUITE_PRIOR_RETRY_MS) await wait(ms);
    expect(result.current.failed).toBe('breakdown');
    expect(result.current.priors?.things).toHaveLength(1);
  });

  it('takes what there is when a first load never gets whole', async () => {
    vi.useFakeTimers();
    rows.mockResolvedValue(part);
    const { result } = renderHook(() => useSuitePriors('p1', 's1'));
    await wait(0);
    for (const ms of SUITE_PRIOR_RETRY_MS) await wait(ms);
    expect(result.current.priors).not.toBeNull();
    expect(result.current.failed).toBe('breakdown');
  });
});

describe('useSuitePriors follows the breakdown, the bible and the casting shortlist live', () => {
  it('reads again once, after a burst of breakdown changes, and stops listening on unmount', async () => {
    vi.useFakeTimers();
    const handlers: Array<() => void> = [];
    const removed = vi.fn();
    const channel = { on: (_e: string, cfg: { table: string }, h: () => void) => { handlers.push(h); expect(cfg.table).toMatch(/^(breakdown_|casting_candidates|character_media|script_characters)/); return channel; }, subscribe: () => channel };
    const topics: string[] = [];
    sb.supabase = { channel: (topic: string, cfg: { config: { private: boolean } }) => { topics.push(topic); expect(cfg.config.private).toBe(true); return channel; }, removeChannel: removed };
    rows.mockResolvedValue(full);
    const { unmount } = renderHook(() => useSuitePriors('p1', 's1'));
    await wait(0);
    expect(topics).toEqual(['project:p1:suite-priors']);
    expect(rows).toHaveBeenCalledTimes(1);
    act(() => { handlers.forEach((h) => h()); handlers[0](); });
    await wait(SUITE_PRIOR_LIVE_MS);
    expect(rows).toHaveBeenCalledTimes(2);
    unmount();
    expect(removed).toHaveBeenCalledWith(channel);
    sb.supabase = {};
  });
});
