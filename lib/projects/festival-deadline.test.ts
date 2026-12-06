import { describe, it, expect } from 'vitest';
import { festivalDeadline } from './festival-deadline';

const today = new Date(2026, 11, 6);
describe('festivalDeadline', () => {
  it('counts days to a planned deadline', () => {
    expect(festivalDeadline({ deadline: '2026-12-11', status: 'planned' }, today)).toEqual({ text: 'closes in 5 days', tone: 'soon' });
    expect(festivalDeadline({ deadline: '2027-02-01', status: 'planned' }, today)?.tone).toBe('ok');
    expect(festivalDeadline({ deadline: '2026-12-07', status: 'planned' }, today)?.text).toBe('closes in 1 day');
  });
  it('says today and past', () => {
    expect(festivalDeadline({ deadline: '2026-12-06', status: 'planned' }, today)?.text).toBe('closes today');
    expect(festivalDeadline({ deadline: '2026-12-03', status: 'planned' }, today)).toEqual({ text: 'closed 3 days ago', tone: 'late' });
    expect(festivalDeadline({ deadline: '2026-12-05', status: 'planned' }, today)?.text).toBe('closed 1 day ago');
  });
  it('says nothing without a date, or once submitted', () => {
    expect(festivalDeadline({ status: 'planned' }, today)).toBeNull();
    expect(festivalDeadline({ deadline: '2026-12-03', status: 'submitted' }, today)).toBeNull();
    expect(festivalDeadline({ deadline: 'soon', status: 'planned' }, today)).toBeNull();
  });
});
