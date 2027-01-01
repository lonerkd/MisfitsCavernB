import { describe, expect, it } from 'vitest';
import { DOOD_CODES, doodCode, effectiveRules, hoursText, INDUSTRY_RULES, mealDueBy, mealPenalty, penaltyAmount, penaltyTiersText, restHours, secondMealPenalty, stampTime, turnaroundCheck } from './rules';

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
  it('charges no meal penalty on time, and one unit a minute past the deadline', () => {
    expect(mealPenalty('07:00', '12:30')).toMatchObject({ minutesLate: 0, units: 0, amountPerPerson: 0 });
    expect(mealPenalty('07:00', '13:00')).toMatchObject({ minutesLate: 0, units: 0 });
    expect(mealPenalty('07:00', '13:01')).toMatchObject({ minutesLate: 1, units: 1, amountPerPerson: INDUSTRY_RULES.mealPenaltyAmount });
  });
  it('allows the grace to its last minute, then counts from the deadline', () => {
    const rules = { ...INDUSTRY_RULES, mealPenaltyGraceMinutes: 12 };
    expect(mealPenalty('07:00', '13:12', rules)).toMatchObject({ minutesLate: 12, units: 0 });
    expect(mealPenalty('07:00', '13:13', rules)).toMatchObject({ minutesLate: 13, units: 1 });
  });
  it('counts every started half-hour', () => {
    expect(mealPenalty('07:00', '13:30')?.units).toBe(1);
    expect(mealPenalty('07:00', '13:31')?.units).toBe(2);
    expect(mealPenalty('07:00', '14:40')).toMatchObject({ minutesLate: 100, units: 4 });
  });
  it('escalates the price of each unit: the first, the second, then every one after', () => {
    const { mealPenaltyAmount: a, mealPenaltySecondAmount: b, mealPenaltyLaterAmount: c } = INDUSTRY_RULES;
    expect(mealPenalty('07:00', '13:01')?.amountPerPerson).toBe(a);
    expect(mealPenalty('07:00', '13:40')?.amountPerPerson).toBe(a + b);
    expect(mealPenalty('07:00', '14:40')?.amountPerPerson).toBe(a + b + 2 * c);
    expect(mealPenalty('07:00', '14:40')?.basis).toMatchObject({ perUnit: a, secondUnit: b, laterUnit: c });
    expect(penaltyAmount(0, INDUSTRY_RULES)).toBe(0);
  });
  it('prices every unit alike when only the first amount is given (rules written before the escalation)', () => {
    const flat = { mealAfterHours: 6, mealPenaltyGraceMinutes: 0, mealPenaltyPeriodMinutes: 30, mealPenaltyAmount: 25 };
    expect(mealPenalty('07:00', '14:40', flat)).toMatchObject({ units: 4, amountPerPerson: 100 });
    expect(penaltyTiersText(mealPenalty('07:00', '14:40', flat)!.basis)).toBe('$25');
    expect(penaltyAmount(3, { mealPenaltyAmount: 10, mealPenaltySecondAmount: 20 })).toBe(50);
  });
  it('words the unit prices as the note prints them', () => {
    expect(penaltyTiersText(mealPenalty('07:00', '13:40')!.basis)).toBe('$25, then $35, then $50');
    expect(penaltyTiersText({ perUnit: 25, secondUnit: 40, laterUnit: 40, periodMinutes: 30, graceMinutes: 0 })).toBe('$25, then $40');
  });
  it('measures the second meal from the return from the first', () => {
    // Back from lunch at 13:30: the second meal is due by 19:30; a 20:10 wrap with none logged is 40 min late.
    expect(secondMealPenalty('13:30', '20:10', INDUSTRY_RULES)).toMatchObject({ minutesLate: 40, units: 2 });
    expect(secondMealPenalty('13:30', '19:30', INDUSTRY_RULES)?.units).toBe(0);
    expect(secondMealPenalty('13:30', '20:10', { ...INDUSTRY_RULES, secondMealAfterHours: 7 })?.units).toBe(0);
    expect(secondMealPenalty(null, '20:10', INDUSTRY_RULES)).toBeNull();
    expect(secondMealPenalty('19:00', '01:30', INDUSTRY_RULES)).toMatchObject({ minutesLate: 30, units: 1 });
  });
  it('reads a meal earlier on the clock than the call as after midnight', () => {
    expect(mealPenalty('18:00', '00:40')).toMatchObject({ minutesLate: 40, units: 2 });
    expect(mealPenalty('18:00', '23:50')?.units).toBe(0);
  });
  it('gives no penalty figure when a time is missing', () => {
    expect(mealPenalty(null, '13:00')).toBeNull();
    expect(mealPenalty('07:00', null)).toBeNull();
    expect(mealPenalty('', '')).toBeNull();
  });
  it('reads a stamp only when it belongs to the shoot day', () => {
    const at = (s: string) => new Date(s).toISOString();
    expect(stampTime('2026-03-02', '07:00:00', at('2026-03-02T13:40:00'))).toBe('13:40');
    expect(stampTime('2026-03-02', '18:00', at('2026-03-03T00:40:00'))).toBe('00:40');
    expect(stampTime('2026-03-02', '07:00', at('2026-03-02T06:50:00'))).toBeNull();
    expect(stampTime('2026-03-02', '07:00', at('2026-03-05T13:00:00'))).toBeNull();
    expect(stampTime(null, '07:00', at('2026-03-02T13:00:00'))).toBeNull();
    expect(stampTime('2026-03-02', '07:00', null)).toBeNull();
  });
  it('words a duration and names the DOOD codes', () => {
    expect(hoursText(9.5)).toBe('9 h 30 min');
    expect(hoursText(10)).toBe('10 h');
    expect(DOOD_CODES.SWF).toBe('Start, work, finish');
  });
  it('derives the DOOD code from day position: SW first, WF last, SWF single, W interior, H hold, blank outside', () => {
    // 5-day shoot: days 0-4, person works days 0, 2, 4; hold on days 1 and 3; blank before 0 or after 4
    expect(doodCode(true, 0, 0, 4)).toBe('SW');
    expect(doodCode(false, 1, 0, 4)).toBe('H');
    expect(doodCode(true, 2, 0, 4)).toBe('W');
    expect(doodCode(false, 3, 0, 4)).toBe('H');
    expect(doodCode(true, 4, 0, 4)).toBe('WF');
  });
  it('doodCode: single working day is SWF; blank before first and after last', () => {
    expect(doodCode(true, 2, 2, 2)).toBe('SWF');
    expect(doodCode(false, 0, 2, 4)).toBe('');
    expect(doodCode(false, 5, 2, 4)).toBe('');
  });
});

describe('effectiveRules', () => {
  it('returns the global defaults when no overrides are given', () => {
    expect(effectiveRules()).toEqual(INDUSTRY_RULES);
    expect(effectiveRules(null)).toEqual(INDUSTRY_RULES);
    expect(effectiveRules({})).toEqual(INDUSTRY_RULES);
  });
  it('applies a single override and leaves the rest at defaults', () => {
    const r = effectiveRules({ turnaroundHours: 12 });
    expect(r.turnaroundHours).toBe(12);
    expect(r.mealAfterHours).toBe(INDUSTRY_RULES.mealAfterHours);
    expect(r.mealPenaltyAmount).toBe(INDUSTRY_RULES.mealPenaltyAmount);
  });
  it('applies multiple overrides', () => {
    const r = effectiveRules({ mealAfterHours: 5, mealPenaltyAmount: 50 });
    expect(r.mealAfterHours).toBe(5);
    expect(r.mealPenaltyAmount).toBe(50);
    expect(r.turnaroundHours).toBe(INDUSTRY_RULES.turnaroundHours);
  });
  it('overridden rules flow through mealDueBy and mealPenalty', () => {
    const rules = effectiveRules({ mealAfterHours: 5 });
    expect(mealDueBy('07:00', rules.mealAfterHours)).toBe('12:00');
    expect(mealDueBy('07:00', INDUSTRY_RULES.mealAfterHours)).toBe('13:00');
  });
});
