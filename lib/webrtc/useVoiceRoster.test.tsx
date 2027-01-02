// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';

type Meta = { name?: string };
const opened: string[] = [];
const removed: string[] = [];
const tables = new Map<string, Record<string, Meta[]>>();
const syncs = new Map<string, () => void>();

vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    channel: (topic: string) => {
      opened.push(topic);
      const ch = {
        topic,
        on: (_t: string, _f: unknown, cb: () => void) => { syncs.set(topic, cb); return ch; },
        subscribe: () => ch,
        presenceState: () => tables.get(topic) ?? {},
        tracked: false,
        track: () => { ch.tracked = true; },
      };
      return ch;
    },
    removeChannel: async (ch: { topic: string }) => { removed.push(ch.topic); },
  },
}));

import { rosterLabel, rosterOf, useVoiceRoster } from './useVoiceRoster';

beforeEach(() => { opened.length = 0; removed.length = 0; tables.clear(); syncs.clear(); });
afterEach(cleanup);

describe('the voice roster', () => {
  it('names people by presence, sorted, with a fallback for an unnamed one', () => {
    expect(rosterOf({ b: [{ name: 'Sam' }], a: [{}], c: [{ name: 'Jordan' }] }).map((p) => p.name)).toEqual(['Jordan', 'Sam', 'Someone']);
  });
  it('says who, with a count past three', () => {
    const p = (n: string) => ({ id: n, name: n });
    expect(rosterLabel([p('Sam')])).toBe('Sam');
    expect(rosterLabel([p('Sam'), p('Jo')])).toBe('Sam and Jo');
    expect(rosterLabel([p('A'), p('B'), p('C'), p('D'), p('E')])).toBe('A, B, C and 2 more');
  });
  it('only listens: reads each room but leaves the one you are in, and closes what it opened', () => {
    tables.set('voice:r1', { u1: [{ name: 'Sam' }] });
    const { result, unmount } = renderHook(() => useVoiceRoster(['r1', 'r2'], 'r2'));
    expect(opened).toEqual(['voice:r1']);
    act(() => syncs.get('voice:r1')!());
    expect(result.current.r1.map((p) => p.name)).toEqual(['Sam']);
    unmount();
    expect(removed).toEqual(['voice:r1']);
  });
});
