import { describe, expect, it } from 'vitest';
import { pitchPlan, planIsEmpty } from './pitch-plan';

describe('pitchPlan', () => {
  it('sums up the budget top line, the dated schedule and the team', () => {
    const p = pitchPlan({
      budget: { planned: 125000.4, lines: 12, approved: true },
      shootDates: ['2027-03-09', '2027-03-02', '2027-03-05'], shootDays: 3,
      team: [{ name: 'Sam', role: 'Owner' }, { name: 'Jordan', role: 'Director' }],
    });
    expect(p.budget).toBe('$125,000 across 12 lines, approved');
    expect(p.schedule).toBe('3 shoot days, 2 Mar 2027 to 9 Mar 2027');
    expect(p.team).toEqual(['Sam · Owner', 'Jordan · Director']);
  });
  it('says so when days exist with no dates, or one date', () => {
    expect(pitchPlan({ budget: null, shootDates: [], shootDays: 2, team: [] }).schedule).toBe('2 shoot days, not yet dated');
    expect(pitchPlan({ budget: null, shootDates: ['2027-03-02'], shootDays: 1, team: [] }).schedule).toBe('1 shoot day, on 2 Mar 2027');
  });
  it('leaves out a budget the reader cannot see or that has no lines, and names an unapproved one', () => {
    expect(pitchPlan({ budget: null, shootDates: [], shootDays: 0, team: [] }).budget).toBeNull();
    expect(pitchPlan({ budget: { planned: 0, lines: 0, approved: false }, shootDates: [], shootDays: 0, team: [] }).budget).toBeNull();
    expect(pitchPlan({ budget: { planned: 1000, lines: 1, approved: false }, shootDates: [], shootDays: 0, team: [] }).budget).toBe('$1,000 across 1 line, not yet approved');
  });
  it('caps the team and skips unnamed people; an empty plan is empty', () => {
    const many = Array.from({ length: 14 }, (_, n) => ({ name: `P${n}`, role: 'Crew' }));
    expect(pitchPlan({ budget: null, shootDates: [], shootDays: 0, team: [{ name: ' ', role: 'x' }, ...many] }).team).toHaveLength(10);
    expect(planIsEmpty(pitchPlan({ budget: null, shootDates: [], shootDays: 0, team: [] }))).toBe(true);
  });
});
