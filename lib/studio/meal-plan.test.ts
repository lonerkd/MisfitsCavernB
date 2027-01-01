import { describe, expect, it } from 'vitest';
import { firstMealBy, mealSuggestion, mealIsLate } from './meal-plan';

describe('meal plan from the call sheet', () => {
  it('first meal six hours after the general call, wrapping past midnight', () => {
    expect(firstMealBy('07:00')).toBe('13:00');
    expect(firstMealBy('7:30 AM')).toBe('13:30');
    expect(firstMealBy('20:15')).toBe('02:15');
    expect(firstMealBy('')).toBeNull();
    expect(firstMealBy('soon')).toBeNull();
    expect(firstMealBy('25:00')).toBeNull();
  });
  it('follows the project\'s own first-meal rule, not the six-hour default', () => {
    expect(firstMealBy('07:00', 5)).toBe('12:00');
    expect(firstMealBy('07:00', 5.5)).toBe('12:30');
    const sheets = [{ id: 'a', shoot_day: 1, general_call: '07:00' }];
    expect(mealSuggestion(1, sheets, [{ call_sheet_id: 'a', crew_user_id: 'u1' }], 5)?.mealTime).toBe('12:00');
  });
  it('counts each person once across their calls, on that day only', () => {
    const sheets = [{ id: 'a', shoot_day: 1, general_call: '07:00' }, { id: 'b', shoot_day: 2, general_call: '09:00' }];
    const calls = [
      { call_sheet_id: 'a', crew_user_id: 'u1' }, { call_sheet_id: 'a', crew_user_id: 'u1' },
      { call_sheet_id: 'a', character_id: 'c1' }, { call_sheet_id: 'a', character_name: 'maya ' }, { call_sheet_id: 'a', character_name: 'MAYA' },
      { call_sheet_id: 'b', crew_user_id: 'u2' }, { call_sheet_id: 'a' },
    ];
    expect(mealSuggestion(1, sheets, calls)).toEqual({ headcount: 3, mealTime: '13:00', generalCall: '07:00' });
    expect(mealSuggestion(2, sheets, calls)?.headcount).toBe(1);
    expect(mealSuggestion(3, sheets, calls)).toBeNull();
  });
  it('says nothing when the sheet has no one called yet', () => {
    expect(mealSuggestion(1, [{ id: 'a', shoot_day: 1, general_call: '07:00' }], [])).toBeNull();
  });
});

describe('mealIsLate', () => {
  it('flags only a time after the deadline; the deadline itself is on time', () => {
    expect(mealIsLate('12:59', '07:00', 6)).toBe(false);
    expect(mealIsLate('13:00', '07:00', 6)).toBe(false);
    expect(mealIsLate('13:01', '07:00:00', 6)).toBe(true);
  });
  it('says nothing without a meal time or a call, or for text that is not a time', () => {
    expect(mealIsLate('', '07:00', 6)).toBe(false);
    expect(mealIsLate(undefined, '07:00', 6)).toBe(false);
    expect(mealIsLate('14:00', null, 6)).toBe(false);
    expect(mealIsLate('after lunch', '07:00', 6)).toBe(false);
    expect(mealIsLate('25:00', '07:00', 6)).toBe(false);
  });
  it('reads a night call across midnight', () => {
    expect(mealIsLate('01:00', '20:00', 6)).toBe(false);
    expect(mealIsLate('02:01', '20:00', 6)).toBe(true);
  });
  it('takes a time shortly before the call as before it, not as the next day', () => {
    expect(mealIsLate('06:30', '07:00', 6)).toBe(false);
  });
  it('reads am and pm', () => {
    expect(mealIsLate('2:00 pm', '07:00', 6)).toBe(true);
    expect(mealIsLate('12:30 PM', '07:00', 6)).toBe(false);
  });
  it('finds the day\'s sheet by its record when both carry the link', () => {
    const sheets = [{ id: 'a', shoot_day: 1, shoot_day_id: 'day-2', general_call: '07:00' }, { id: 'b', shoot_day: 2, shoot_day_id: 'day-1', general_call: '06:00' }];
    const calls = [{ call_sheet_id: 'b', crew_user_id: 'u1' }];
    expect(mealSuggestion({ id: 'day-1', day_number: 1 }, sheets, calls)?.generalCall).toBe('06:00');
  });
});
