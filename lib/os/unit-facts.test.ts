import { describe, expect, it } from 'vitest';
import { unitFacts } from './unit-facts';
import { EMPTY_CONTEXT, FACT_KEYS, isAsked, type BriefQuestion } from '@/lib/brief/core';

describe('unitFacts', () => {
  it('counts episodes and cuts and sums words and minutes', () => {
    const f = unitFacts([
      { kind: 'episode', fields: {} }, { kind: 'episode', fields: {} }, { kind: 'cut', fields: { minutes: 22 } },
      { kind: 'chapter', fields: { words: 4000 } }, { kind: 'chapter', fields: { words: 'x', par_minutes: 5 } },
    ]);
    expect(f).toEqual({ units: 5, episodes: 2, cuts: 1, words: 4000, minutes: 27 });
  });
  it('is zero for nothing and ignores junk', () => {
    expect(unitFacts([{ kind: 'x', fields: null }])).toMatchObject({ units: 1, words: 0, minutes: 0 });
    expect(unitFacts([]).units).toBe(0);
  });
  it('a question can ask by the unit', () => {
    expect((FACT_KEYS as readonly string[]).includes('episodes')).toBe(true);
    const q = { key: 'q', ask_when: { facts: { episodes: { min: 3 } } } } as unknown as BriefQuestion;
    expect(isAsked(q, {}, null, null, { ...EMPTY_CONTEXT, episodes: 2 })).toBe(false);
    expect(isAsked(q, {}, null, null, { ...EMPTY_CONTEXT, episodes: 3 })).toBe(true);
  });
});
