import { describe, expect, it } from 'vitest';
import { EMPTY_SIGNALS } from '../progress';
import { answersOf, evaluate, explainAnswers, type Condition } from './condition';
import { checkCondition } from './check';

const s = EMPTY_SIGNALS;

describe('conditions that read the brief (intent)', () => {
  it('answered, chose and atleast read the answers; no answer reads as no', () => {
    const a = { goal: ['festivals', 'sales'], format: 'short', target_runtime: 12 };
    expect(evaluate({ op: 'answered', key: 'goal' }, s, a)).toBe(true);
    expect(evaluate({ op: 'answered', key: 'budget' }, s, a)).toBe(false);
    expect(evaluate({ op: 'chose', key: 'goal', values: ['festivals'] }, s, a)).toBe(true);
    expect(evaluate({ op: 'chose', key: 'goal', values: ['ads'] }, s, a)).toBe(false);
    expect(evaluate({ op: 'chose', key: 'format', values: ['short'] }, s, a)).toBe(true);
    expect(evaluate({ op: 'atleast', key: 'target_runtime', value: 10 }, s, a)).toBe(true);
    expect(evaluate({ op: 'atleast', key: 'target_runtime', value: 20 }, s, a)).toBe(false);
    expect(evaluate({ op: 'chose', key: 'goal', values: ['festivals'] }, s)).toBe(false);
    expect(evaluate({ op: 'atleast', key: 'goal', value: 1 }, s, a)).toBe(false);
  });

  it('combines with the other operators', () => {
    const c: Condition = { op: 'all', of: [{ op: 'chose', key: 'goal', values: ['festivals'] }, { op: 'not', of: { op: 'answered', key: 'budget' } }] };
    expect(evaluate(c, s, { goal: ['festivals'] })).toBe(true);
    expect(evaluate(c, s, { goal: ['festivals'], budget: 5 })).toBe(false);
  });

  it('names the questions it reads, once each, and what they said', () => {
    const c: Condition = { op: 'any', of: [{ op: 'answered', key: 'goal' }, { op: 'chose', key: 'goal', values: ['x'] }, { op: 'atleast', key: 'budget', value: 1 }] };
    expect(answersOf(c)).toEqual(['goal', 'budget']);
    expect(answersOf(null)).toEqual([]);
    expect(explainAnswers(['goal', 'budget'], { goal: ['x'] })).toEqual([{ question: 'goal', value: ['x'] }, { question: 'budget', value: null }]);
  });

  it('the checker accepts good ones and refuses malformed or unknown questions', () => {
    expect(checkCondition({ op: 'chose', key: 'goal', values: ['festivals'] }, { questions: ['goal'] }).ok).toBe(true);
    expect(checkCondition({ op: 'atleast', key: 'target_runtime', value: 10 }).ok).toBe(true);
    expect(checkCondition({ op: 'answered', key: 'nope' }, { questions: ['goal'] }).ok).toBe(false);
    expect(checkCondition({ op: 'answered', key: 'Bad Key' }).ok).toBe(false);
    expect(checkCondition({ op: 'chose', key: 'goal', values: [] }).ok).toBe(false);
    expect(checkCondition({ op: 'chose', key: 'goal', values: ['a'], extra: 1 }).ok).toBe(false);
    expect(checkCondition({ op: 'atleast', key: 'x', value: 'ten' }).ok).toBe(false);
  });
});

describe('answers reach the rules that run on a project', () => {
  it('a milestone whose rule reads an answer is done when the signals carry it', async () => {
    const { compileMilestones } = await import('../progress');
    const [m] = compileMilestones([{ id: 'pitch-festivals', stage: 'development', label: 'x', hint: 'x', place: { kind: 'hub' }, done: { op: 'chose', key: 'goal', values: ['festivals'] }, crafts: [] } as never]);
    expect(m.done({ ...s, answers: { goal: ['festivals'] } })).toBe(true);
    expect(m.done({ ...s, answers: { goal: ['ads'] } })).toBe(false);
    expect(m.done(s)).toBe(false);
  });
});
