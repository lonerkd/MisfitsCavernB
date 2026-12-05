// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const t = vi.hoisted(() => ({
  fetchProjectSignals: vi.fn(),
  rpc: vi.fn(),
  eq: vi.fn(),
}));
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    rpc: t.rpc,
    from: () => ({ select: () => ({ eq: t.eq }) }),
  },
}));

import { EMPTY_SIGNALS } from './progress';
import { EMPTY_CONTEXT } from '@/lib/brief/core';
import { FACT_SOURCES } from './fact-sources';
import {
  BRIEF_EVENT, FACTS_JOIN_MS, FACTS_TTL_MS, PROGRESS_EVENT, forgetProjectFacts, readAnswers, readContext, sharedFactRead,
} from './facts';

const signals = (scenes: number) => ({ ...EMPTY_SIGNALS, scenes });
// The progress signals ride the same shared read (readSignals in lib/supabase/progress is exactly this).
const readSignals = (id: string, o: { fresh?: boolean } = {}) =>
  sharedFactRead(`${id}|signals`, () => t.fetchProjectSignals(id) as Promise<ReturnType<typeof signals>>, !!o.fresh);

beforeEach(() => {
  vi.useFakeTimers();
  forgetProjectFacts();
  t.fetchProjectSignals.mockReset();
  t.rpc.mockReset();
  t.eq.mockReset();
});
afterEach(() => { vi.useRealTimers(); });

describe('one read of a project’s facts for every surface', () => {
  it('concurrent asks for the same project ride one request', async () => {
    t.fetchProjectSignals.mockResolvedValue(signals(3));
    const [a, b, c] = await Promise.all([readSignals('p1'), readSignals('p1'), readSignals('p1')]);
    expect(t.fetchProjectSignals).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
    expect(b).toBe(c);
    expect(a?.scenes).toBe(3);
  });

  it('a read that landed is reused for a few seconds, then read again', async () => {
    t.fetchProjectSignals.mockResolvedValueOnce(signals(1)).mockResolvedValueOnce(signals(2));
    expect((await readSignals('p1'))?.scenes).toBe(1);
    vi.advanceTimersByTime(FACTS_TTL_MS - 1);
    expect((await readSignals('p1'))?.scenes).toBe(1);
    vi.advanceTimersByTime(2);
    expect((await readSignals('p1'))?.scenes).toBe(2);
    expect(t.fetchProjectSignals).toHaveBeenCalledTimes(2);
  });

  it('a fresh ask never reuses a read that already landed', async () => {
    t.fetchProjectSignals.mockResolvedValueOnce(signals(1)).mockResolvedValueOnce(signals(2));
    await readSignals('p1');
    expect((await readSignals('p1', { fresh: true }))?.scenes).toBe(2);
  });

  it('fresh asks from several panels seeing the same change share one request', async () => {
    let land!: (v: unknown) => void;
    t.fetchProjectSignals.mockReturnValueOnce(new Promise((r) => { land = r; }));
    const first = readSignals('p1', { fresh: true });
    vi.advanceTimersByTime(FACTS_JOIN_MS - 1);
    const second = readSignals('p1', { fresh: true });
    land(signals(4));
    expect(await first).toBe(await second);
    expect(t.fetchProjectSignals).toHaveBeenCalledTimes(1);
  });

  it('a fresh ask long after a pending read started does not wait on the stale one', async () => {
    t.fetchProjectSignals.mockReturnValueOnce(new Promise(() => {})).mockResolvedValueOnce(signals(5));
    void readSignals('p1');
    vi.advanceTimersByTime(FACTS_JOIN_MS + 1);
    expect((await readSignals('p1', { fresh: true }))?.scenes).toBe(5);
  });

  it('a failed read is not kept: the next ask tries again', async () => {
    t.fetchProjectSignals.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(signals(6));
    await expect(readSignals('p1')).rejects.toThrow('down');
    expect((await readSignals('p1'))?.scenes).toBe(6);
  });

  it('another project is its own read', async () => {
    t.fetchProjectSignals.mockImplementation(async (id: string) => signals(id === 'p1' ? 1 : 2));
    const [a, b] = await Promise.all([readSignals('p1'), readSignals('p2')]);
    expect([a?.scenes, b?.scenes]).toEqual([1, 2]);
  });

  it('a change to a project’s progress or brief forgets that project’s reads, and only that project’s', async () => {
    t.fetchProjectSignals.mockResolvedValue(signals(1));
    t.eq.mockResolvedValue({ data: [{ question: 'tone', value: 'dark' }], error: null });
    await Promise.all([readSignals('p1'), readSignals('p2'), readAnswers('p1')]);
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: { projectId: 'p1' } }));
    await Promise.all([readSignals('p1'), readSignals('p2')]);
    expect(t.fetchProjectSignals).toHaveBeenCalledTimes(3);
    window.dispatchEvent(new CustomEvent(BRIEF_EVENT, { detail: { projectId: 'p1' } }));
    expect(await readAnswers('p1')).toEqual({ tone: 'dark' });
    expect(t.eq).toHaveBeenCalledTimes(2);
  });

  it('the Brief’s context fills what the server leaves out, and says when it could not read', async () => {
    t.rpc.mockResolvedValueOnce({ data: { scenes: 7 }, error: null });
    expect(await readContext('p1')).toEqual({ ...EMPTY_CONTEXT, scenes: 7 });
    t.rpc.mockResolvedValueOnce({ data: null, error: { message: 'no' } });
    await expect(readContext('p2')).rejects.toThrow('Could not read the project');
  });

  it('the brief answers fail with a plain message', async () => {
    t.eq.mockResolvedValueOnce({ data: null, error: { message: 'no' } });
    await expect(readAnswers('p1')).rejects.toThrow('Could not load the brief');
  });
});

describe('every fact says where it comes from', () => {
  it('names every fact both reads return, and nothing they do not', () => {
    expect(Object.keys(FACT_SOURCES.signals).sort()).toEqual(Object.keys(EMPTY_SIGNALS).sort());
    expect(Object.keys(FACT_SOURCES.context).sort()).toEqual(Object.keys(EMPTY_CONTEXT).sort());
  });

  it('two facts with the same name in the two reads never mean the same words', () => {
    for (const key of Object.keys(FACT_SOURCES.context) as Array<keyof typeof FACT_SOURCES.context>) {
      const twin = (FACT_SOURCES.signals as Record<string, { means: string }>)[key];
      if (!twin || key === 'scenes') continue;
      expect(twin.means, key).not.toBe(FACT_SOURCES.context[key].means);
    }
  });
});
