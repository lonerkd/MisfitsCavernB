import { describe, expect, it } from 'vitest';
import { guideDayFacts, lastShotDay, sheetThatCounts, type GuideDayInput } from './shoot-day-facts';

const base: GuideDayInput = { today: '2027-03-10', dayDates: [], sheets: [], acks: [], hours: [], offloads: [] };
const day = (over: Partial<GuideDayInput>) => guideDayFacts({ ...base, ...over });

describe('the day the Guide reads', () => {
  it('is the last dated day on or before today', () => {
    expect(lastShotDay(['2027-03-08', '2027-03-12', null, '2027-03-10'], '2027-03-10')).toBe('2027-03-10');
    expect(lastShotDay(['2027-03-12'], '2027-03-10')).toBeNull();
  });

  it('picks the sheet of the next day, or the last one once the shoot is over', () => {
    const sheets = [
      { id: 'd1', shoot_date: '2027-03-08', version: 1 },
      { id: 'd3', shoot_date: '2027-03-12', version: 1 },
      { id: 'd2', shoot_date: '2027-03-10', version: 2 },
    ];
    expect(sheetThatCounts(sheets, '2027-03-09')?.id).toBe('d2');
    expect(sheetThatCounts(sheets, '2027-03-10')?.id).toBe('d2');
    expect(sheetThatCounts(sheets, '2027-03-20')?.id).toBe('d3');
    expect(sheetThatCounts([{ id: 'a', shoot_date: null, version: 1 }, { id: 'b', shoot_date: null, version: 1 }], '2027-03-10')?.id).toBe('b');
    expect(sheetThatCounts([], '2027-03-10')).toBeNull();
  });
});

describe('Check your call sheet', () => {
  const sheets = [{ id: 'd1', shoot_date: '2027-03-08', version: 1 }, { id: 'd2', shoot_date: '2027-03-11', version: 2 }];

  it('does not tick for an old day when the next day is unread', () => {
    expect(day({ sheets, acks: [{ call_sheet_id: 'd1', version: 1 }] }).my_sheets_seen).toBe(0);
  });

  it('ticks once the next day is acknowledged at its current version', () => {
    expect(day({ sheets, acks: [{ call_sheet_id: 'd2', version: 2 }] }).my_sheets_seen).toBe(1);
  });

  it('opens again when the sheet is re-issued after it was read', () => {
    expect(day({ sheets, acks: [{ call_sheet_id: 'd2', version: 1 }] }).my_sheets_seen).toBe(0);
  });

  it('stays open with no issued sheet', () => {
    expect(day({}).my_sheets_seen).toBe(0);
  });
});

describe('Log your hours and back up the cards', () => {
  const dayDates = ['2027-03-08', '2027-03-10', '2027-03-12'];

  it('count only the last day shot', () => {
    const f = day({
      dayDates,
      hours: [{ work_date: '2027-03-08' }],
      offloads: [{ date: '2027-03-08', status: 'verified' }],
    });
    expect(f.my_hours).toBe(0);
    expect(f.offloads).toBe(0);
    const g = day({
      dayDates,
      hours: [{ work_date: '2027-03-08' }, { work_date: '2027-03-10' }],
      offloads: [{ date: '2027-03-10', status: 'verified' }, { date: '2027-03-10', status: 'pending' }, { status: 'verified' }],
    });
    expect(g.my_hours).toBe(1);
    expect(g.offloads).toBe(2);
    expect(g.offloads_pending).toBe(1);
  });

  it('a call sheet date counts as a shoot day too', () => {
    expect(day({ sheets: [{ id: 's', shoot_date: '2027-03-09', version: 1 }], hours: [{ work_date: '2027-03-09' }] }).my_hours).toBe(1);
  });

  it('count everything before the first dated day, as before', () => {
    const f = day({ dayDates: ['2027-04-01', null], hours: [{ work_date: '2027-02-01' }], offloads: [{ status: 'pending' }] });
    expect(f.my_hours).toBe(1);
    expect(f.offloads).toBe(1);
    expect(f.offloads_pending).toBe(1);
  });
});
