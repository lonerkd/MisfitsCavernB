import { describe, expect, it } from 'vitest';
import { DOOD_CODES, hoursText, INDUSTRY_RULES, mealDueBy, restHours, turnaroundCheck } from './rules';

const day1 = { date: '2026-03-02', call: '07:00', wrap: '19:30' };

describe('industry rules', () => {
  it('measures rest from wrap to the next call', () => {
    expect(restHours(day1, { date: '2026-03-03', call: '07:00', wrap: null })).toBeCloseTo(11.5);
  });
  it('flags a turnaround under the rule and passes one at or over it', () => {
    expect(turnaroundCheck(day1, { date: '2026-03-03', call: '05:00', wrap: null })).toMatchObject({ short: true, required: INDUSTRY_RULES.turnaroundHours });
    expect(turnaroundCheck(day1, { date: '2026-03-03', call: '05:30', wrap: null })?.short).toBe(false);
  });
  it('treats a wrap earlier on the clock than the call as after midnight', () => {
    const night = { date: '2026-03-02', call: '18:00', wrap: '02:00' };
    expect(restHours(night, { date: '2026-03-03', call: '14:00', wrap: null })).toBeCloseTo(12);
  });
  it('gives nothing when a date or time is missing', () => {
    expect(turnaroundCheck({ date: null, call: '07:00', wrap: '19:00' }, { date: '2026-03-03', call: '07:00', wrap: null })).toBeNull();
    expect(turnaroundCheck(day1, { date: '2026-03-03', call: '', wrap: null })).toBeNull();
    expect(turnaroundCheck({ ...day1, wrap: null }, { date: '2026-03-03', call: '07:00', wrap: null })).toBeNull();
  });
  it('says when the first meal is due, and wraps past midnight', () => {
    expect(mealDueBy('07:00')).toBe('13:00');
    expect(mealDueBy('19:30')).toBe('01:30');
    expect(mealDueBy(null)).toBeNull();
  });
  it('words a duration and names the DOOD codes', () => {
    expect(hoursText(9.5)).toBe('9 h 30 min');
    expect(hoursText(10)).toBe('10 h');
    expect(DOOD_CODES.SWF).toBe('Start, work, finish');
  });
});
