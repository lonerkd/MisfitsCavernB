import { describe, expect, it } from 'vitest';
import { dayByNumber, dayOfSheet, isOnShootDay, scenesOnShootDay, sheetOfDay } from './on-day';

const d1 = { id: 'day-1', day_number: 1 };
const d2 = { id: 'day-2', day_number: 2 };

describe('isOnShootDay', () => {
  it('follows the link to the day record when both sides have one', () => {
    expect(isOnShootDay({ shoot_day_id: 'day-1', shoot_day: 1 }, d1)).toBe(true);
    expect(isOnShootDay({ shoot_day_id: 'day-1', shoot_day: 1 }, d2)).toBe(false);
  });

  it('lets the link win over a number that disagrees', () => {
    expect(isOnShootDay({ shoot_day_id: 'day-2', shoot_day: 1 }, d1)).toBe(false);
    expect(isOnShootDay({ shoot_day_id: 'day-2', shoot_day: 1 }, d2)).toBe(true);
  });

  it('places an unlinked scene by its number', () => {
    expect(isOnShootDay({ shoot_day_id: null, shoot_day: 2 }, d2)).toBe(true);
    expect(isOnShootDay({ shoot_day: 2 }, d1)).toBe(false);
  });

  it('falls back to the number when the reader has no record for the day yet', () => {
    expect(isOnShootDay({ shoot_day_id: 'day-1', shoot_day: 1 }, { day_number: 1 })).toBe(true);
    expect(isOnShootDay({ shoot_day_id: 'day-1', shoot_day: 1 }, { id: null, day_number: 2 })).toBe(false);
  });

  it('puts an unnumbered scene on a day only when the reader says which', () => {
    expect(isOnShootDay({ shoot_day: null }, d1)).toBe(false);
    expect(isOnShootDay({ shoot_day: null }, d1, 1)).toBe(true);
    expect(isOnShootDay({ shoot_day: null }, d2, 1)).toBe(false);
  });
});

describe('the helpers around it', () => {
  it('keeps the scenes of one day, in order', () => {
    const scenes = [{ id: 'a', shoot_day_id: 'day-2', shoot_day: 2 }, { id: 'b', shoot_day_id: 'day-1', shoot_day: 1 }, { id: 'c', shoot_day_id: 'day-2', shoot_day: 2 }];
    expect(scenesOnShootDay(scenes, d2).map((s) => s.id)).toEqual(['a', 'c']);
  });

  it('finds a day record by number, and reads a call sheet as its day', () => {
    expect(dayByNumber([d1, d2], 2)).toEqual({ id: 'day-2', day_number: 2 });
    expect(dayByNumber([d1], 3)).toEqual({ id: null, day_number: 3 });
    expect(dayOfSheet({ shoot_day: 4, shoot_day_id: 'day-4' })).toEqual({ id: 'day-4', day_number: 4 });
    expect(dayOfSheet({ shoot_day: 4 })).toEqual({ id: null, day_number: 4 });
  });
});

describe('sheetOfDay', () => {
  const sheets = [{ id: 's1', shoot_day: 1, shoot_day_id: 'day-1' }, { id: 's2', shoot_day: 2, shoot_day_id: 'day-2' }, { id: 's3', shoot_day: 3, shoot_day_id: null }];
  it('finds the sheet linked to the day record first', () => {
    expect(sheetOfDay(sheets, d2)?.id).toBe('s2');
    expect(sheetOfDay(sheets, { id: 'day-2', day_number: 1 })?.id).toBe('s2');
  });
  it('finds a sheet by number when it or the reader has no link', () => {
    expect(sheetOfDay(sheets, { id: 'day-3', day_number: 3 })?.id).toBe('s3');
    expect(sheetOfDay(sheets, 1)?.id).toBe('s1');
    expect(sheetOfDay(sheets, { id: null, day_number: 2 })?.id).toBe('s2');
  });
  it('does not take a sheet linked to another day just because its number matches', () => {
    expect(sheetOfDay(sheets, { id: 'day-9', day_number: 1 })).toBeUndefined();
    expect(sheetOfDay(sheets, 4)).toBeUndefined();
  });
});
