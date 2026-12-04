import { describe, it, expect } from 'vitest';
import { effectiveDayRate, labourAmount, labourPlan, type LabourPerson } from './labour';

const person = (userId: string, name: string, craft: string | null, dayRate: number | null = null): LabourPerson =>
  ({ userId, name, craft, dayRate });

describe('labour amounts (rates x days)', () => {
  it('multiplies days by rate to the cent', () => {
    expect(labourAmount(6, 250)).toBe(1500);
    expect(labourAmount(2.5, 333.33)).toBe(833.33);
    expect(labourAmount('4', '125.50')).toBe(502);
  });

  it('zero days is a real zero, at any rate', () => {
    expect(labourAmount(0, 500)).toBe(0);
    expect(labourAmount(0, 0)).toBe(0);
  });

  it('a missing factor is zero here; the plan is what keeps a missing rate from being read as free labour', () => {
    expect(labourAmount(null, 500)).toBe(0);
    expect(labourAmount(5, null)).toBe(0);
    expect(labourAmount(undefined, undefined)).toBe(0);
  });
});

describe('the rate in force', () => {
  it("a person's own rate wins over their craft's default", () => {
    expect(effectiveDayRate(300, 200)).toEqual({ rate: 300, source: 'person' });
  });
  it("the craft's default fills in when the person has none", () => {
    expect(effectiveDayRate(null, 200)).toEqual({ rate: 200, source: 'craft' });
  });
  it('neither anywhere is unrated, and a stored zero is a rate, not a gap', () => {
    expect(effectiveDayRate(null, null)).toEqual({ rate: null, source: null });
    expect(effectiveDayRate(0, 200)).toEqual({ rate: 0, source: 'person' });
    expect(effectiveDayRate(null, 0)).toEqual({ rate: 0, source: 'craft' });
  });
});

describe('the labour plan', () => {
  const defaults = new Map<string, number | null>([['Gaffer', 275], ['Actor', null], ['Grip', null]]);

  it('prices cast by their day out of days and crew by the shoot days', () => {
    const plan = labourPlan({
      people: [person('u-lead', 'Lead Actor', 'Actor', 400), person('u-gaff', 'Gail Gaffer', 'Gaffer')],
      craftDefaults: defaults,
      castings: [{ characterName: 'HERO', crewUserId: 'u-lead' }],
      dood: [{ name: 'HERO', worked: 5 }, { name: 'VILLAIN', worked: 3 }],
      shootDays: 8,
    });
    const lead = plan.rows.find((r) => r.userId === 'u-lead')!;
    expect(lead).toMatchObject({ days: 5, castDays: 5, rate: 400, rateSource: 'person', amount: 2000 });
    const gaff = plan.rows.find((r) => r.userId === 'u-gaff')!;
    expect(gaff).toMatchObject({ days: 8, castDays: 0, rate: 275, rateSource: 'craft', amount: 2200 });
    expect(plan.total).toBe(4200);
    expect(plan.unrated).toEqual([]);
  });

  it('sums the days of every character a person plays', () => {
    const plan = labourPlan({
      people: [person('u-two', 'Two Hats', 'Actor', 100)],
      craftDefaults: defaults,
      castings: [
        { characterName: 'HERO', crewUserId: 'u-two' },
        { characterName: 'VILLAIN', crewUserId: 'u-two' },
      ],
      dood: [{ name: 'HERO', worked: 5 }, { name: 'VILLAIN', worked: 3 }],
      shootDays: 8,
    });
    expect(plan.rows[0]).toMatchObject({ days: 8, castDays: 8, amount: 800 });
  });

  it('changing the schedule changes the cost: the same people on a longer shoot cost more', () => {
    const base = {
      people: [person('u-lead', 'Lead Actor', 'Actor', 400), person('u-gaff', 'Gail Gaffer', 'Gaffer')],
      craftDefaults: defaults,
      castings: [{ characterName: 'HERO', crewUserId: 'u-lead' }],
    };
    const short = labourPlan({ ...base, dood: [{ name: 'HERO', worked: 5 }], shootDays: 8 });
    const long = labourPlan({ ...base, dood: [{ name: 'HERO', worked: 7 }], shootDays: 10 });
    expect(short.total).toBe(4200);
    expect(long.total).toBe(2800 + 2750);
    expect(long.total).toBeGreaterThan(short.total);
  });

  it('an unrated person is named with their days and kept out of the total, never priced at zero', () => {
    const plan = labourPlan({
      people: [person('u-grip', 'Gary Grip', 'Grip'), person('u-gaff', 'Gail Gaffer', 'Gaffer')],
      craftDefaults: defaults,
      castings: [],
      dood: [],
      shootDays: 4,
    });
    const grip = plan.rows.find((r) => r.userId === 'u-grip')!;
    expect(grip).toMatchObject({ days: 4, rate: null, amount: null });
    expect(plan.total).toBe(1100);
    expect(plan.unrated).toEqual([{ name: 'Gary Grip', days: 4 }]);
    expect(plan.unratedDays).toBe(4);
  });

  it('a cast member whose scenes are not scheduled yet works zero days, and a rated zero is not unrated', () => {
    const plan = labourPlan({
      people: [person('u-lead', 'Lead Actor', 'Actor', 400)],
      craftDefaults: defaults,
      castings: [{ characterName: 'HERO', crewUserId: 'u-lead' }],
      dood: [{ name: 'HERO', worked: 0 }],
      shootDays: 6,
    });
    expect(plan.rows[0]).toMatchObject({ days: 0, amount: 0 });
    expect(plan.unrated).toEqual([]);
    expect(plan.total).toBe(0);
  });

  it('no shoot days and no castings price nobody and total nothing', () => {
    const plan = labourPlan({
      people: [person('u-gaff', 'Gail Gaffer', 'Gaffer')],
      craftDefaults: defaults, castings: [], dood: [], shootDays: 0,
    });
    expect(plan.rows[0]).toMatchObject({ days: 0, amount: 0 });
    expect(plan.total).toBe(0);
  });
});
