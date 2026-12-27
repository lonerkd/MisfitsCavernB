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
  BRIEF_EVENT, FACTS_JOIN_MS, FACTS_TTL_MS, PROGRESS_EVENT, forgetProjectFacts, readAnswers, readContext, readGraph, readState, sharedFactRead,
} from './facts';

const GRAPH = { scenes: 4, characters: 3, locations: 2, shoot_days: 1, shots: 0, elements: 9, items: 2 };
const state = (over: Record<string, unknown> = {}) => ({ data: { signals: { scenes: 4 }, context: { scenes: 4 }, answers: { tone: 'dark' }, graph: GRAPH, ...over }, error: null });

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
    t.rpc.mockResolvedValue(state());
    await Promise.all([readSignals('p1'), readSignals('p2'), readAnswers('p1')]);
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: { projectId: 'p1' } }));
    await Promise.all([readSignals('p1'), readSignals('p2')]);
    expect(t.fetchProjectSignals).toHaveBeenCalledTimes(3);
    window.dispatchEvent(new CustomEvent(BRIEF_EVENT, { detail: { projectId: 'p1' } }));
    expect(await readAnswers('p1')).toEqual({ tone: 'dark' });
    expect(t.rpc).toHaveBeenCalledTimes(2);
  });

  it('the context carries the project’s items measured in the format’s own unit', async () => {
    t.rpc.mockResolvedValueOnce(state({ context: { scenes: 7 } }));
    t.eq.mockResolvedValueOnce({ data: [{ kind: 'episode', fields: {} }, { kind: 'cut', fields: { minutes: 20 } }], error: null });
    expect(await readContext('p9')).toEqual({ ...EMPTY_CONTEXT, scenes: 7, units: 2, episodes: 1, cuts: 1, minutes: 20 });
  });

  it('the Brief’s context fills what the server leaves out, and says when it could not read', async () => {
    t.rpc.mockResolvedValueOnce(state({ context: { scenes: 7 } }));
    expect(await readContext('p1')).toEqual({ ...EMPTY_CONTEXT, scenes: 7 });
    t.rpc.mockResolvedValueOnce({ data: null, error: { message: 'no' } });
    await expect(readContext('p2')).rejects.toThrow('Could not read the project');
  });

  it('the brief answers fail with a plain message', async () => {
    t.rpc.mockResolvedValueOnce({ data: null, error: { message: 'no' } });
    await expect(readAnswers('p1')).rejects.toThrow('Could not load the brief');
  });
});

describe('one state read serves the brief, the context and the graph', () => {
  it('the context, the answers and the graph counts together cost one request', async () => {
    t.rpc.mockResolvedValue(state());
    const [context, answers, graph] = await Promise.all([readContext('p1'), readAnswers('p1'), readGraph('p1')]);
    expect(t.rpc).toHaveBeenCalledTimes(1);
    expect(t.rpc).toHaveBeenCalledWith('project_state', { p_project: 'p1' });
    expect(context.scenes).toBe(4);
    expect(answers).toEqual({ tone: 'dark' });
    expect(graph).toEqual(GRAPH);
  });

  it('a project the caller cannot see reads as empty, not as an error', async () => {
    t.rpc.mockResolvedValue({ data: null, error: null });
    expect(await readState('p1')).toBeNull();
    expect(await readContext('p1')).toEqual(EMPTY_CONTEXT);
    expect(await readAnswers('p1')).toEqual({});
    expect(await readGraph('p1')).toBeNull();
  });

  it('a server that has no project_state yet is read the old way, three reads, with no graph counts', async () => {
    t.rpc.mockImplementation(async (name: string) => {
      if (name === 'project_state') return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.project_state' } };
      if (name === 'project_progress') return { data: { status: 'development' }, error: null };
      return { data: { scenes: 2 }, error: null };
    });
    t.eq.mockResolvedValue({ data: [{ question: 'tone', value: 'dark' }], error: null });
    const s = await readState('p1');
    expect(s).toEqual({ signals: { status: 'development' }, context: { ...EMPTY_CONTEXT, scenes: 2 }, answers: { tone: 'dark' }, graph: null, development: null, paperwork: null, money: null });
  });

  it('an error raised inside the function is not mistaken for a missing one, even if its words are alike', async () => {
    t.rpc.mockResolvedValue({ data: null, error: { code: '42P01', message: 'relation "public.shots" does not exist' } });
    await expect(readState('p1')).rejects.toThrow('Could not read the project');
    expect(t.rpc).toHaveBeenCalledTimes(1);
  });

  it('the old way answers null for an outsider too, even when the other reads complain about it', async () => {
    t.rpc.mockImplementation(async (name: string) => {
      if (name === 'project_state') return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.project_state(p_project)' } };
      if (name === 'project_progress') return { data: null, error: null };
      return { data: null, error: { message: 'denied' } };
    });
    t.eq.mockResolvedValue({ data: null, error: { message: 'denied' } });
    expect(await readState('p1')).toBeNull();
  });

  it('a real failure is not mistaken for a missing function', async () => {
    t.rpc.mockResolvedValue({ data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } });
    await expect(readState('p1')).rejects.toThrow('Could not read the project');
    expect(t.rpc).toHaveBeenCalledTimes(1);
  });
});

describe('every fact says where it comes from', () => {
  it('names every fact both reads return, and nothing they do not', () => {
    expect(Object.keys(FACT_SOURCES.signals).sort()).toEqual(Object.keys(EMPTY_SIGNALS).sort());
    expect(Object.keys(FACT_SOURCES.context).sort()).toEqual(Object.keys(EMPTY_CONTEXT).sort());
    expect(Object.keys(FACT_SOURCES.graph).sort()).toEqual(Object.keys(GRAPH).sort());
  });

  it('two facts with the same name in the two reads never mean the same words', () => {
    for (const key of Object.keys(FACT_SOURCES.context) as Array<keyof typeof FACT_SOURCES.context>) {
      const twin = (FACT_SOURCES.signals as Record<string, { means: string }>)[key];
      if (!twin || key === 'scenes') continue;
      expect(twin.means, key).not.toBe(FACT_SOURCES.context[key].means);
    }
  });
});
