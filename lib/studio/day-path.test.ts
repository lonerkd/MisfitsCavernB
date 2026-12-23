import { describe, it, expect } from 'vitest';
import { dayPath, offloadsOn, todayLocal, type DayFacts } from './day-path';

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

describe('offloadsOn', () => {
  const entries = [
    { date: '2026-12-06', status: 'verified' },
    { date: '2026-12-06', status: 'pending' },
    { date: '2026-12-05', status: 'pending' },
    { status: 'verified' },
  ];
  it('counts only the cards dated that day, and names the undated ones apart', () => {
    expect(offloadsOn(entries, '2026-12-06')).toEqual({ total: 2, pending: 1, undated: 1 });
    expect(offloadsOn(entries, '2026-12-07')).toEqual({ total: 0, pending: 0, undated: 1 });
  });
  it('counts every card when the day has no date', () => {
    expect(offloadsOn(entries, null)).toEqual({ total: 4, pending: 2, undated: 0 });
  });
  it('tells the crew why an undated log does not prove the backup', () => {
    const f = { ...base, offloads: offloadsOn(entries, '2026-12-07') };
    expect(dayPath(f).steps.find((s) => s.id === 'backup')).toMatchObject({ done: false });
    expect(dayPath(f).steps.find((s) => s.id === 'backup')?.detail).toContain('1 older entry carry no date');
  });
  it('dates a card the day it is offloaded, on this device', () => {
    expect(todayLocal(new Date(2026, 11, 6, 23, 59))).toBe('2026-12-06');
  });
});
