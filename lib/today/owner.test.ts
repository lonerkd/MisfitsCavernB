import { describe, expect, it } from 'vitest';
import { isOverBudget, ownerRows, unackedSheets, withScheduledDays, type OwnerData } from './owner';

const TODAY = '2026-10-12';
const projects = [{ id: 'a', title: 'Alpha', phase: 'development' }, { id: 'b', title: 'Bravo', phase: 'production' }];
const none: OwnerData = { pendingCrew: [], openTasks: [], sheets: [] };

describe('ownerRows', () => {
  it('a quiet project needs nothing', () => {
    const [row] = ownerRows([projects[0]], none, TODAY);
    expect(row).toMatchObject({ pendingCrew: 0, overdueTasks: 0, openTasks: 0, next: null, needsYou: false });
  });

  it('counts unanswered invites and tasks past their date', () => {
    const rows = ownerRows(projects, {
      pendingCrew: [{ project_id: 'a' }, { project_id: 'a' }],
      openTasks: [{ project_id: 'a', due_date: '2026-10-01' }, { project_id: 'a', due_date: '2026-10-20' }, { project_id: 'a', due_date: null }],
      sheets: [],
    }, TODAY);
    const a = rows.find((r) => r.id === 'a')!;
    expect(a).toMatchObject({ pendingCrew: 2, overdueTasks: 1, openTasks: 3, needsYou: true });
  });

  it('finds the next shoot day and flags a call sheet not issued for a day within the week', () => {
    const soon = ownerRows([projects[1]], { ...none, sheets: [
      { project_id: 'b', shoot_date: '2026-10-09', shoot_day: 1, issued_at: null }, // past: ignored
      { project_id: 'b', shoot_date: '2026-10-15', shoot_day: 2, issued_at: null },
      { project_id: 'b', shoot_date: '2026-10-14', shoot_day: 3, issued_at: null },
    ] }, TODAY)[0];
    expect(soon.next).toEqual({ date: '2026-10-14', day: 3, issued: false });
    expect(soon.needsYou).toBe(true);

    const issued = ownerRows([projects[1]], { ...none, sheets: [{ project_id: 'b', shoot_date: '2026-10-14', shoot_day: 3, issued_at: '2026-10-10T10:00:00Z' }] }, TODAY)[0];
    expect(issued.needsYou).toBe(false);

    const far = ownerRows([projects[1]], { ...none, sheets: [{ project_id: 'b', shoot_date: '2026-11-30', shoot_day: 1, issued_at: null }] }, TODAY)[0];
    expect(far.next?.date).toBe('2026-11-30');
    expect(far.needsYou).toBe(false);
  });

  it('puts what needs the owner first, then by title', () => {
    const rows = ownerRows(projects, { ...none, pendingCrew: [{ project_id: 'b' }] }, TODAY);
    expect(rows.map((r) => r.id)).toEqual(['b', 'a']);
  });
});

describe('withScheduledDays', () => {
  const sheet = (day: number, date: string, issued: string | null = null) => ({ project_id: 'p1', shoot_date: date, shoot_day: day, issued_at: issued });

  it('adds a dated day that has no call sheet, as not issued', () => {
    expect(withScheduledDays([], [{ project_id: 'p1', day_number: 2, shoot_date: '2026-12-01' }])).toEqual([sheet(2, '2026-12-01')]);
  });
  it('keeps the call sheet when the day has one (it knows whether it was issued)', () => {
    const issued = sheet(1, '2026-12-01', '2026-11-20T10:00:00Z');
    expect(withScheduledDays([issued], [{ project_id: 'p1', day_number: 1, shoot_date: '2026-12-01' }])).toEqual([issued]);
  });
  it('ignores undated days and other projects\' days are kept apart', () => {
    const out = withScheduledDays([], [
      { project_id: 'p1', day_number: 1, shoot_date: null },
      { project_id: 'p2', day_number: 1, shoot_date: '2026-12-03' },
    ]);
    expect(out).toEqual([{ project_id: 'p2', shoot_date: '2026-12-03', shoot_day: 1, issued_at: null }]);
  });
  it('an issued sheet that fell outside the date window still counts as issued', () => {
    const out = withScheduledDays([], [{ project_id: 'p1', day_number: 1, shoot_date: '2026-12-01' }], [{ project_id: 'p1', shoot_day: 1, issued_at: '2026-11-20T10:00:00Z' }]);
    expect(out).toEqual([sheet(1, '2026-12-01', '2026-11-20T10:00:00Z')]);
  });
  it('the schedule\'s date wins over the sheet\'s copy of it', () => {
    const out = withScheduledDays([sheet(2, '2026-12-05', 'x')], [{ project_id: 'p1', day_number: 2, shoot_date: '2026-12-01' }]);
    expect(out).toEqual([sheet(2, '2026-12-01', 'x')]);
  });
  it('makes the owner row show the next day and flag it when the week is near and nothing has gone out', () => {
    const data: OwnerData = { pendingCrew: [], openTasks: [], sheets: withScheduledDays([], [{ project_id: 'p1', day_number: 1, shoot_date: '2026-11-04' }]) };
    const [row] = ownerRows([{ id: 'p1', title: 'Harbor', phase: 'production' }], data, '2026-11-02');
    expect(row.next).toEqual({ date: '2026-11-04', day: 1, issued: false });
    expect(row.needsYou).toBe(true);
  });
});

describe('unackedSheets', () => {
  const sheet = (over: Partial<Parameters<typeof unackedSheets>[0][number]> = {}) => ({ id: 's1', project_id: 'a', shoot_day: 1, shoot_date: '2026-10-14', version: 2, issued_at: '2026-10-10T00:00:00Z', ...over });
  const crew = [{ project_id: 'a', user_id: 'u1' }, { project_id: 'a', user_id: 'u2' }, { project_id: 'a', user_id: null }, { project_id: 'b', user_id: 'u3' }];
  const ack = (user_id: string, version = 2) => ({ call_sheet_id: 's1', user_id, version });

  it('counts confirmed crew without an acknowledgement of the current version', () => {
    expect(unackedSheets([sheet()], [], crew, [ack('u1'), ack('u2', 1), ack('stranger')], TODAY))
      .toEqual([{ id: 's1', project_id: 'a', shoot_day: 1, date: '2026-10-14', waiting: 1, of: 2 }]);
  });
  it('leaves out a sheet everyone has seen, a draft, a past day and a project with no crew', () => {
    expect(unackedSheets([sheet()], [], crew, [ack('u1'), ack('u2')], TODAY)).toEqual([]);
    expect(unackedSheets([sheet({ issued_at: null })], [], crew, [], TODAY)).toEqual([]);
    expect(unackedSheets([sheet({ shoot_date: '2026-10-01' })], [], crew, [], TODAY)).toEqual([]);
    expect(unackedSheets([sheet({ project_id: 'z' })], [], crew, [], TODAY)).toEqual([]);
  });
  it('takes the date from the schedule when the day has one', () => {
    expect(unackedSheets([sheet({ shoot_date: '2026-10-01' })], [{ project_id: 'a', day_number: 1, shoot_date: '2026-10-20' }], crew, [], TODAY)[0].date).toBe('2026-10-20');
  });
  it('reaches the owner row, which then needs them', () => {
    const [row] = ownerRows([projects[0]], { ...none, unacked: unackedSheets([sheet()], [], crew, [], TODAY) }, TODAY);
    expect(row.unacked).toHaveLength(1);
    expect(row.needsYou).toBe(true);
  });
});

describe('isOverBudget (the same rule as the over-budget alert)', () => {
  const line = (amount: number, fringe_amount = 0) => ({ amount, fringe_amount });
  it('is over only when spend is strictly more than the lines plus fringes', () => {
    expect(isOverBudget([line(100, 20)], [{ amount: 120 }])).toBe(false);
    expect(isOverBudget([line(100, 20)], [{ amount: 100 }, { amount: 20.01 }])).toBe(true);
    expect(isOverBudget([line(0.1), line(0.2)], [{ amount: 0.3 }])).toBe(false);
  });
  it('is never over without a plan above zero', () => {
    expect(isOverBudget([], [{ amount: 50 }])).toBe(false);
    expect(isOverBudget([line(0)], [{ amount: 50 }])).toBe(false);
  });
  it('counts approved hours that carry a rate, and nothing else of the timesheets', () => {
    const h = (hours: number, rate: number | null, status: string) => ({ hours, rate, status });
    expect(isOverBudget([line(1000)], [], [h(10, 50, 'approved'), h(11, 50, 'approved')])).toBe(true);
    expect(isOverBudget([line(1000)], [], [h(10, 50, 'approved'), h(20, 50, 'submitted'), h(8, null, 'approved')])).toBe(false);
    expect(isOverBudget([line(1000)], [{ amount: 500 }], [h(10, 50, 'approved')])).toBe(false);
    expect(isOverBudget([line(1000)], [{ amount: 500.01 }], [h(10, 50, 'approved')])).toBe(true);
  });
  it('flags the owner row', () => {
    const [row] = ownerRows([projects[0]], { ...none, overBudget: ['a'] }, TODAY);
    expect(row).toMatchObject({ overBudget: true, needsYou: true });
  });
});

describe('a day is matched to its sheet by the day record, not the number', () => {
  const day = { id: 'd-new', project_id: 'p', day_number: 2, shoot_date: '2030-01-10' };
  it('dates a sheet from its own day even when another day holds its old number', () => {
    // The sheet was made for day 1 (id d-old) which was later renumbered to 2; day 1 is now a different record.
    const sheets = [{ project_id: 'p', shoot_date: '2030-01-01', shoot_day: 1, shoot_day_id: 'd-old', issued_at: '2029-12-01' }];
    const days = [{ id: 'd-old', project_id: 'p', day_number: 2, shoot_date: '2030-01-20' }, { id: 'd-other', project_id: 'p', day_number: 1, shoot_date: '2030-01-05' }];
    expect(withScheduledDays(sheets, days).find((s) => s.shoot_day_id === 'd-old')?.shoot_date).toBe('2030-01-20');
  });
  it('does not let a sheet with a link cover a different day that holds its number', () => {
    const sheets = [{ project_id: 'p', shoot_date: '2030-01-01', shoot_day: 2, shoot_day_id: 'd-elsewhere', issued_at: '2029-12-01' }];
    const out = withScheduledDays(sheets, [day]);
    expect(out.map((s) => s.shoot_day_id)).toEqual(['d-elsewhere', 'd-new']);
    expect(out[1].issued_at).toBeNull();
  });
  it('still matches by number when a row carries no link', () => {
    const sheets = [{ project_id: 'p', shoot_date: null, shoot_day: 2, issued_at: '2029-12-01' }];
    const out = withScheduledDays(sheets, [day]);
    expect(out).toHaveLength(1);
    expect(out[0].shoot_date).toBe('2030-01-10');
  });
});
