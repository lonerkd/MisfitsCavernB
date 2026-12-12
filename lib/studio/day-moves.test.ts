import { describe, expect, it } from 'vitest';
import { dayTargets, firstUnusedDay, insertBlocked, sentDayInMove } from './day-moves';

describe('sentDayInMove', () => {
  it('finds the first sent day a move would shift, in either direction', () => {
    const sent = new Set([3, 6]);
    expect(sentDayInMove(5, 2, sent)).toBe(3);
    expect(sentDayInMove(2, 7, sent)).toBe(3);
    expect(sentDayInMove(4, 5, sent)).toBeNull();
    expect(sentDayInMove(6, 8, sent)).toBe(6);
  });
});

describe('firstUnusedDay', () => {
  it('is one past the highest day any list uses', () => {
    expect(firstUnusedDay([1, 4], [6], [null, 2])).toBe(7);
    expect(firstUnusedDay([], [])).toBe(1);
  });
});

describe('dayTargets', () => {
  it('lists every other day, marking the ones a sent sheet blocks', () => {
    expect(dayTargets(4, 5, new Set([2]))).toEqual([
      { day: 1, blocked: 'Day 2 has a sent call sheet' },
      { day: 2, blocked: 'Day 2 has a sent call sheet' },
      { day: 3 },
      { day: 5 },
    ]);
  });
  it('refuses every target when the day itself is sent', () => {
    expect(dayTargets(1, 3, new Set([1])).every((t) => t.blocked === 'Day 1 has a sent call sheet')).toBe(true);
  });
});

describe('insertBlocked', () => {
  it('is refused when a sent day would be pushed later', () => {
    expect(insertBlocked(2, 6, new Set([4]))).toBe('Day 4 has a sent call sheet');
    expect(insertBlocked(5, 6, new Set([4]))).toBeUndefined();
  });
});
