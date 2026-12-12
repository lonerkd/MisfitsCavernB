// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { findJumpTarget, groupLongList, readLongListChoice, stepLongListIndex, writeLongListChoice } from './long-list';

describe('groupLongList', () => {
  const scenes = [
    { n: 1, place: 'CAVE' },
    { n: 2, place: 'RIDGE' },
    { n: 3, place: 'CAVE' },
    { n: 4, place: '' },
  ];

  it('keeps input order inside a group and first-seen order across groups', () => {
    const groups = groupLongList(scenes, (s) => s.place, (k) => k || 'No location');
    expect(groups.map((g) => g.label)).toEqual(['CAVE', 'RIDGE', 'No location']);
    expect(groups[0].items.map((s) => s.n)).toEqual([1, 3]);
  });

  it('sorts group keys when asked, but the empty bucket still lands last', () => {
    const groups = groupLongList(scenes, (s) => s.place, (k) => k || 'No location', (a, b) => a.localeCompare(b));
    expect(groups.map((g) => g.label)).toEqual(['CAVE', 'RIDGE', 'No location']);
  });

  it('returns nothing for an empty list', () => {
    expect(groupLongList([], () => 'x', (k) => k)).toEqual([]);
  });
});

describe('findJumpTarget', () => {
  const scenes = [
    { label: '1', heading: 'INT. ROOM 21 - DAY' },
    { label: '2', heading: 'EXT. RIDGE - DAWN' },
    { label: '12A', heading: 'INT. CAVE - NIGHT' },
    { label: '13', heading: 'INT. CAVE MOUTH - NIGHT' },
  ];

  it('lands an exact scene number or locked label, case-insensitively', () => {
    expect(findJumpTarget(scenes, '2')).toBe(1);
    expect(findJumpTarget(scenes, ' 12a ')).toBe(2);
  });

  it('never substring-matches a bare number into a heading', () => {
    expect(findJumpTarget(scenes, '21')).toBe(-1);
  });

  it('prefers a heading prefix over a heading that merely contains the query', () => {
    expect(findJumpTarget(scenes, 'int. cave mouth')).toBe(3);
    expect(findJumpTarget(scenes, 'cave')).toBe(2);
    expect(findJumpTarget(scenes, 'ridge')).toBe(1);
  });

  it('misses cleanly on an empty or unmatched query', () => {
    expect(findJumpTarget(scenes, '')).toBe(-1);
    expect(findJumpTarget(scenes, 'harbour')).toBe(-1);
  });
});

describe('stepLongListIndex', () => {
  it('moves and clamps at both ends instead of wrapping', () => {
    expect(stepLongListIndex(0, 1, 184)).toBe(1);
    expect(stepLongListIndex(183, 1, 184)).toBe(183);
    expect(stepLongListIndex(0, -1, 184)).toBe(0);
    expect(stepLongListIndex(50, 10, 184)).toBe(60);
  });

  it('enters from the right end when nothing is focused yet', () => {
    expect(stepLongListIndex(-1, 1, 184)).toBe(0);
    expect(stepLongListIndex(-1, -1, 184)).toBe(183);
    expect(stepLongListIndex(-1, 1, 0)).toBe(-1);
  });
});

describe('device-local choices', () => {
  it('round-trips a valid choice and falls back on anything else', () => {
    writeLongListChoice('mc_test_density', 'compact');
    expect(readLongListChoice('mc_test_density', ['comfortable', 'compact'] as const, 'comfortable')).toBe('compact');
    writeLongListChoice('mc_test_density', 'sideways');
    expect(readLongListChoice('mc_test_density', ['comfortable', 'compact'] as const, 'comfortable')).toBe('comfortable');
    expect(readLongListChoice('mc_test_missing', ['comfortable', 'compact'] as const, 'comfortable')).toBe('comfortable');
  });
});
