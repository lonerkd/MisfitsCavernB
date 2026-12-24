import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const handlers: Array<() => void> = [];
  const filters: Array<{ table: string; filter: string }> = [];
  const channel: { on: ReturnType<typeof vi.fn>; subscribe: ReturnType<typeof vi.fn> } = {
    on: vi.fn((_t: string, f: { table: string; filter: string }, cb: () => void) => { filters.push(f); handlers.push(cb); return channel; }),
    subscribe: vi.fn(() => channel),
  };
  return {
    handlers, filters, channel,
    mk: vi.fn((..._a: unknown[]) => channel),
    rm: vi.fn(),
    announce: vi.fn(),
  };
});
vi.mock('@/lib/supabase/client', () => ({ supabase: { channel: (...a: unknown[]) => h.mk(...a), removeChannel: (c: unknown) => h.rm(c) } }));
vi.mock('@/lib/supabase/progress', () => ({ announceProgressChange: (id: string) => h.announce(id) }));

import { FACT_TABLES, FACTS_SETTLE_MS, watchProjectFacts } from './liveFacts';

beforeEach(() => { vi.useFakeTimers(); h.handlers.length = 0; h.filters.length = 0; h.mk.mockClear(); h.rm.mockClear(); h.announce.mockClear(); });
afterEach(() => { vi.useRealTimers(); });

describe('watchProjectFacts', () => {
  it('opens one private channel for the project, filtered to it, on every table the fact read counts', () => {
    const stop = watchProjectFacts('p1');
    expect(h.mk).toHaveBeenCalledWith('project:p1:facts', { config: { private: true } });
    expect(h.filters.map((f) => f.table)).toEqual([...FACT_TABLES]);
    expect(h.filters.every((f) => f.filter === 'project_id=eq.p1')).toBe(true);
    stop();
  });

  it('shares the channel between panels and closes it with the last one', () => {
    const a = watchProjectFacts('p2');
    const b = watchProjectFacts('p2');
    expect(h.mk).toHaveBeenCalledTimes(1);
    a(); a();
    expect(h.rm).not.toHaveBeenCalled();
    b();
    expect(h.rm).toHaveBeenCalledTimes(1);
  });

  it('turns a burst of changes into one announcement, after it settles', () => {
    const stop = watchProjectFacts('p3');
    h.handlers[0](); h.handlers[3](); h.handlers[5]();
    vi.advanceTimersByTime(FACTS_SETTLE_MS - 1);
    expect(h.announce).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(h.announce).toHaveBeenCalledTimes(1);
    expect(h.announce).toHaveBeenCalledWith('p3');
    stop();
  });

  it('announces nothing after it is stopped', () => {
    const stop = watchProjectFacts('p4');
    h.handlers[0]();
    stop();
    vi.advanceTimersByTime(FACTS_SETTLE_MS * 2);
    expect(h.announce).not.toHaveBeenCalled();
  });
});
