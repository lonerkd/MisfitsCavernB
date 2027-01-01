import { describe, expect, it } from 'vitest';
import { eraChoices, eraLabel, matchesEra, sortByEra, type EraScene } from './scene-era';

const sc = (id: string, n: number, years?: number[] | null, story_layer?: string | null): EraScene => ({ id, scene_number: n, ordinal: n - 1, years, story_layer });

describe('scene era', () => {
  it('labels a year, a span, a layer, and nothing', () => {
    expect(eraLabel({ years: [1964] })).toBe('1964');
    expect(eraLabel({ years: [1964, 1962] })).toBe('1962 to 1964');
    expect(eraLabel({ years: [1964], story_layer: 'FLASHBACK' })).toBe('1964 · FLASHBACK');
    expect(eraLabel({ years: null, story_layer: null })).toBe('');
  });
  const all = [sc('a', 1, [1964], 'FLASHBACK'), sc('b', 2), sc('c', 3, [1962]), sc('d', 4, [1964])];
  it('offers each year and layer with its count', () => {
    expect(eraChoices(all)).toEqual([
      { key: 'y:1962', label: '1962', count: 1 }, { key: 'y:1964', label: '1964', count: 2 }, { key: 'l:FLASHBACK', label: 'FLASHBACK', count: 1 },
    ]);
  });
  it('filters by year, layer and none', () => {
    expect(all.filter((s) => matchesEra(s, 'y:1964')).map((s) => s.id)).toEqual(['a', 'd']);
    expect(all.filter((s) => matchesEra(s, 'l:FLASHBACK')).map((s) => s.id)).toEqual(['a']);
    expect(all.filter((s) => matchesEra(s, 'none')).map((s) => s.id)).toEqual(['b']);
    expect(all.filter((s) => matchesEra(s, '')).length).toBe(4);
  });
  it('sorts earliest first, undated last, script order for ties', () => {
    expect(sortByEra(all).map((s) => s.id)).toEqual(['c', 'a', 'd', 'b']);
  });
});
