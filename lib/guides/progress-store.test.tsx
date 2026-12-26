// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

// The Next card, the Guide panel and the brain each mount useGuideProgress side by side.
// They must read one shared state: a tick in one is seen by the others at once.
const server = vi.hoisted(() => ({ ticks: [{ step_key: 'a' }] as Array<{ step_key: string }>, onInsert: null as null | (() => void), opened: [] as Array<{ topic: string; filter: unknown }> }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    channel: (topic: string, opts: unknown) => {
      const ch = {
        on: (_t: string, filter: unknown, cb: () => void) => { server.opened.push({ topic, filter: { ...(filter as object), opts } }); server.onInsert = cb; return ch; },
        subscribe: () => ch,
      };
      return ch;
    },
    removeChannel: vi.fn(),
    from: (table: string) => {
      const b: Record<string, unknown> = {
        select: () => b,
        eq: () => b,
        maybeSingle: async () => ({ data: { workflow: null, hidden: false }, error: null }),
        upsert: async () => ({ error: null }),
        delete: () => b,
        in: async () => ({ error: null }),
        then: (resolve: (v: unknown) => void) => resolve({ data: table === 'project_guide_ticks' ? server.ticks : [], error: null }),
      };
      return b;
    },
  },
}));

import { useGuideProgress } from './index';

afterEach(cleanup);

describe('useGuideProgress (shared)', () => {
  it('two surfaces on the same project and person share one state', async () => {
    const next = renderHook(() => useGuideProgress('p-shared', 'u1'));
    const panel = renderHook(() => useGuideProgress('p-shared', 'u1'));
    await waitFor(() => expect(next.result.current.loaded).toBe(true));
    expect(panel.result.current.progress.done).toEqual(['a']);

    await act(async () => { await next.result.current.update({ done: ['a', 'b'] }); });
    expect(panel.result.current.progress.done).toEqual(['a', 'b']);

    await act(async () => { await panel.result.current.update({ hidden: true }); });
    expect(next.result.current.progress.hidden).toBe(true);
  });

  it('another project is its own state', async () => {
    const a = renderHook(() => useGuideProgress('p-one', 'u1'));
    const b = renderHook(() => useGuideProgress('p-two', 'u1'));
    await waitFor(() => expect(a.result.current.loaded && b.result.current.loaded).toBe(true));
    await act(async () => { await a.result.current.update({ done: ['x'] }); });
    expect(b.result.current.progress.done).toEqual(['a']);
  });

  it('reads the project\'s ticks again when the page comes back into view, so another person\'s tick reaches this one', async () => {
    const view = renderHook(() => useGuideProgress('p-live', 'u1'));
    await waitFor(() => expect(view.result.current.loaded).toBe(true));
    expect(view.result.current.progress.done).toEqual(['a']);
    server.ticks = [{ step_key: 'a' }, { step_key: 'table-read' }];
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    await waitFor(() => expect(view.result.current.progress.done).toEqual(['a', 'table-read']));
    server.ticks = [{ step_key: 'a' }];
  });
});

describe("another person's tick, live", () => {
  it('listens for INSERT only, on a private project topic, and reads the ticks again when one arrives', async () => {
    server.ticks = [{ step_key: 'a' }];
    const h = renderHook(() => useGuideProgress('p-live', 'u9'));
    await waitFor(() => expect(h.result.current.loaded).toBe(true));
    expect(server.opened.at(-1)).toMatchObject({ topic: 'project:p-live:guide', filter: { event: 'INSERT', table: 'project_guide_ticks', filter: 'project_id=eq.p-live', opts: { config: { private: true } } } });
    server.ticks = [{ step_key: 'a' }, { step_key: 'z' }];
    await act(async () => { server.onInsert?.(); });
    await waitFor(() => expect(h.result.current.progress.done).toEqual(['a', 'z']));
  });
});
