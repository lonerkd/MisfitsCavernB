import { describe, it, expect } from 'vitest';
import { dayPath, type DayFacts } from './day-path';

const base: DayFacts = {
  issued: false, seen: null,
  clock: { call: null, rolling: null, lunch: null, back: null, wrap: null },
  scenes: { done: 0, total: 3 }, offloads: { total: 0, pending: 0 }, hoursLogged: null,
};
const at = '2026-12-06T14:00:00Z';

describe('dayPath', () => {
  it('starts at the call sheet and moves on as the data says', () => {
    expect(dayPath(base).current?.id).toBe('sheet');
    expect(dayPath({ ...base, issued: true }).current?.id).toBe('call');
    expect(dayPath({ ...base, issued: true, clock: { ...base.clock, call: at } }).current?.id).toBe('rolling');
    expect(dayPath({ ...base, issued: true, clock: { ...base.clock, call: at, rolling: at } }).current?.id).toBe('scenes');
  });
  it('asks the viewer to read their call only when they have one', () => {
    expect(dayPath(base).steps.some((s) => s.id === 'seen')).toBe(false);
    const p = dayPath({ ...base, issued: true, seen: false });
    expect(p.current?.id).toBe('seen');
    expect(dayPath({ ...base, issued: true, seen: true }).steps.find((s) => s.id === 'seen')?.done).toBe(true);
  });
  it('keeps the scenes step open until every scene is wrapped, and says how far', () => {
    const p = dayPath({ ...base, issued: true, clock: { ...base.clock, call: at, rolling: at }, scenes: { done: 1, total: 3 } });
    expect(p.steps.find((s) => s.id === 'scenes')).toMatchObject({ done: false, detail: '1 of 3 scenes wrapped.' });
    expect(dayPath({ ...base, scenes: { done: 0, total: 0 } }).steps.find((s) => s.id === 'scenes')?.done).toBe(false);
  });
  it('lets the end of the day wait for the wrap, then asks for the cards and the hours', () => {
    const wrapped = { ...base, issued: true, clock: { call: at, rolling: at, lunch: null, back: null, wrap: at }, scenes: { done: 3, total: 3 } };
    expect(dayPath(wrapped).current?.id).toBe('backup');
    expect(dayPath({ ...wrapped, offloads: { total: 2, pending: 1 } }).steps.find((s) => s.id === 'backup')?.detail).toBe('1 of 2 cards still wait for a checksum.');
    const carded = { ...wrapped, offloads: { total: 2, pending: 0 }, hoursLogged: false };
    expect(dayPath(carded).current?.id).toBe('hours');
    const all = dayPath({ ...carded, hoursLogged: true });
    expect(all.current).toBeNull();
    expect(all.done).toBe(all.steps.length);
  });
});
