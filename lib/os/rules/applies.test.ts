import { afterEach, describe, expect, it } from 'vitest';
import { EMPTY_SIGNALS, MILESTONES, computeProgress } from '../progress';
import { checkPatch } from './check';
import { applyRuleRows } from './live';

afterEach(() => applyRuleRows([]));
const festival = () => MILESTONES.find((m) => m.id === 'festival')!;
const withGoal = (goal?: string[]) => ({ ...EMPTY_SIGNALS, ...(goal ? { answers: { goal } } : {}) });

describe('a milestone that applies only by the brief', () => {
  it('asks for a festival submission when the brief has no goal yet, or aims at festivals or sales', () => {
    expect(festival().done(withGoal())).toBe(false);
    expect(festival().done(withGoal(['festivals']))).toBe(false);
    expect(festival().done(withGoal(['online', 'distribution']))).toBe(false);
  });
  it('reads as done for a project whose brief rules festivals out', () => {
    expect(festival().done(withGoal(['online']))).toBe(true);
    expect(festival().done(withGoal(['portfolio', 'client']))).toBe(true);
  });
  it('still reads the submissions when it applies', () => {
    expect(festival().done({ ...withGoal(['festivals']), festivals_submitted: 1 })).toBe(true);
  });
  it('names the brief and the submissions among what it reads', () => {
    expect(festival().reads).toContain('festivals_submitted');
  });
  it('an admin can change or clear the condition, and a bad one is refused', () => {
    applyRuleRows([{ key: 'milestone:festival', off: false, patch: { applies: null } }]);
    expect(festival().done(withGoal(['online']))).toBe(false);
    expect(checkPatch('milestone', { applies: { op: 'nope' } }).ok).toBe(false);
    expect(checkPatch('milestone', { applies: { op: 'chose', key: 'goal', values: ['online'] } }).ok).toBe(true);
  });
  it('lists a milestone that does not apply as "not for this project", outside the counts', () => {
    const find = (s: ReturnType<typeof withGoal>) => {
      const p = computeProgress(s);
      const phase = p.phases.find((ph) => ph.milestones.some((m) => m.id === 'festival'))!;
      return { phase, m: phase.milestones.find((m) => m.id === 'festival')! };
    };
    const off = find(withGoal(['online']));
    const on = find(withGoal(['festivals']));
    expect(off.m).toMatchObject({ done: true, notFor: true });
    expect(on.m.notFor).toBeUndefined();
    expect(off.phase.total).toBe(on.phase.total - 1);
    expect(off.phase.done).toBe(on.phase.done);
  });
});
