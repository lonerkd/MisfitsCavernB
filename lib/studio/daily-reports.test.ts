import { describe, expect, it } from 'vitest';
import { dailyReports, hasWrapText, newWrapNote, type WrapNote } from './daily-reports';

const w = (id: string, dayNumber: number, date = '2026-03-13'): WrapNote => ({ id, date, dayNumber, shotsGot: 0, pages: '', incidents: '', notes: id });

describe('dailyReports', () => {
  it('one row per shoot day, from the call sheets and the wrap records, in day order', () => {
    const rows = dailyReports([{ shoot_day: 2 }, { shoot_day: 1 }], [w('a', 2)]);
    expect(rows.map((r) => [r.day, !!r.sheet, r.wrap?.id ?? null])).toEqual([[1, true, null], [2, true, 'a']]);
  });
  it('a wrap record for a day with no call sheet still has its row, so nothing written is hidden', () => {
    expect(dailyReports([], [w('a', 5)])).toEqual([{ day: 5, sheet: null, wrap: w('a', 5), extra: [] }]);
  });
  it('two records for one day: the newest leads, the other is kept beside it', () => {
    const [row] = dailyReports([{ shoot_day: 3 }], [w('old', 3, '2026-03-01'), w('new', 3, '2026-03-02')]);
    expect(row.wrap?.id).toBe('new');
    expect(row.extra.map((x) => x.id)).toEqual(['old']);
  });
  it('an old record whose day came back as text, with a field missing, still joins its call sheet', () => {
    const old = { id: 'o', date: '2026-03-01', dayNumber: '2', shotsGot: 3, pages: '' } as unknown as Parameters<typeof dailyReports>[1][number];
    const rows = dailyReports([{ shoot_day: 2 }], [old]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ day: 2, sheet: { shoot_day: 2 }, wrap: { id: 'o', dayNumber: 2, incidents: '', notes: '' } });
  });
  it('two records with the same date: the one written later leads', () => {
    const [row] = dailyReports([], [w('first', 3, '2026-03-02'), w('second', 3, '2026-03-02')]);
    expect(row.wrap?.id).toBe('second');
    expect(row.extra.map((x) => x.id)).toEqual(['first']);
  });
  it('a record counts as written only when it holds incidents or notes', () => {
    expect(hasWrapText({ incidents: ' ', notes: '' })).toBe(false);
    expect(hasWrapText({ incidents: '', notes: 'ok' })).toBe(true);
    expect(hasWrapText(null)).toBe(false);
  });
  it('a new wrap note carries the day and its date and leaves the typed figures empty', () => {
    expect(newWrapNote(4, '2026-03-14', { incidents: 'none', notes: 'ok' }, 'w-1')).toEqual({ id: 'w-1', shoot_day_id: null, date: '2026-03-14', dayNumber: 4, shotsGot: 0, pages: '', incidents: 'none', notes: 'ok' });
    expect(newWrapNote(4, null, { incidents: '', notes: '' }, 'w-2').date).toBe('');
  });
});

describe('a wrap note linked to its shoot day', () => {
  it('is made with the day it was written for', () => {
    expect(newWrapNote(4, '2026-03-14', { incidents: '', notes: 'ok' }, 'w-1', 'day-4').shoot_day_id).toBe('day-4');
  });
  it('follows its day when the days are renumbered', () => {
    const linked: WrapNote = { ...w('a', 2), shoot_day_id: 'day-x' };
    const rows = dailyReports([{ shoot_day: 3 }], [linked], (id) => (id === 'day-x' ? 3 : undefined));
    expect(rows.map((r) => [r.day, r.wrap?.id ?? null])).toEqual([[3, 'a']]);
  });
  it('keeps its typed day when its linked day is not known', () => {
    const linked: WrapNote = { ...w('a', 2), shoot_day_id: 'gone' };
    expect(dailyReports([], [linked], () => undefined).map((r) => r.day)).toEqual([2]);
  });
});
