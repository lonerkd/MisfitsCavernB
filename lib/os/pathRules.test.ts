// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const t = vi.hoisted(() => ({ rpc: vi.fn(), order: vi.fn(), apply: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: { rpc: t.rpc, from: () => ({ select: () => ({ order: t.order }) }) },
}));
vi.mock('./rules/live', () => ({ applyRuleRows: (rows: unknown) => t.apply(rows) }));

import { FACTS_TTL_MS, forgetPathRules, forgetProjectFacts, readPathRules, readState } from './facts';

const ROWS = [{ key: 'milestone:a', patch: { label: 'A' }, off: false }, { key: 'need:b', patch: {}, off: true }];
const state = (over: Record<string, unknown> = {}) => ({ data: { signals: {}, context: {}, answers: {}, graph: null, rules: ROWS, ...over }, error: null });

beforeEach(() => { vi.useFakeTimers(); forgetProjectFacts(); t.rpc.mockReset(); t.order.mockReset(); t.apply.mockReset(); });
afterEach(() => { vi.useRealTimers(); });

describe('the rules a list reads and the rules a project page reads are one store read', () => {
  it('asks for the same rows in the same order as project_state carries them (by key)', async () => {
    t.order.mockResolvedValue({ data: ROWS, error: null });
    await readPathRules();
    expect(t.order).toHaveBeenCalledWith('key');
    expect(t.apply).toHaveBeenCalledWith(ROWS);
  });

  it('makes no request when a state read applied the rules a moment ago', async () => {
    t.rpc.mockResolvedValue(state());
    await readState('p1');
    expect(t.apply).toHaveBeenCalledWith(ROWS);
    await readPathRules();
    expect(t.order).not.toHaveBeenCalled();
  });

  it('asks again once the shared window has passed (stale)', async () => {
    t.rpc.mockResolvedValue(state());
    await readState('p1');
    vi.advanceTimersByTime(FACTS_TTL_MS + 1);
    t.order.mockResolvedValue({ data: ROWS, error: null });
    await readPathRules();
    expect(t.order).toHaveBeenCalledTimes(1);
  });

  it('asks when the state read carried no rules (a server before project_state.rules)', async () => {
    t.rpc.mockResolvedValue({ data: { signals: {}, context: {}, answers: {}, graph: null }, error: null });
    await readState('p1');
    t.order.mockResolvedValue({ data: ROWS, error: null });
    await readPathRules();
    expect(t.order).toHaveBeenCalledTimes(1);
  });

  it('shares one request between lists that ask together, and a fresh read always asks', async () => {
    t.order.mockResolvedValue({ data: ROWS, error: null });
    await Promise.all([readPathRules(), readPathRules()]);
    expect(t.order).toHaveBeenCalledTimes(1);
    await readPathRules({ fresh: true });
    expect(t.order).toHaveBeenCalledTimes(2);
  });

  it('leaves the rules in force when the read fails, and does not throw (unknown)', async () => {
    t.order.mockResolvedValue({ data: null, error: { message: 'nope' } });
    await expect(readPathRules()).resolves.toBeUndefined();
    expect(t.apply).not.toHaveBeenCalled();
    t.order.mockResolvedValue({ data: ROWS, error: null });
    await readPathRules(); // the failure was not kept
    expect(t.apply).toHaveBeenCalledWith(ROWS);
  });

  it('an admin edit makes the next read ask again', async () => {
    t.rpc.mockResolvedValue(state());
    await readState('p1');
    forgetPathRules();
    t.order.mockResolvedValue({ data: ROWS, error: null });
    await readPathRules();
    expect(t.order).toHaveBeenCalledTimes(1);
  });
});
