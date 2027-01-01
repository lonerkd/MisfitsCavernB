import { describe, it, expect } from 'vitest';
import { uniqueLocationsOf } from './useEditorPill';

describe('uniqueLocationsOf', () => {
  it('counts each place once per heading, most-used first', () => {
    const r = uniqueLocationsOf([{ text: 'INT. KITCHEN - DAY' }, { text: 'EXT. RIDGE - DAWN' }, { text: 'INT. KITCHEN - NIGHT' }]);
    expect(r).toEqual([['KITCHEN', 2], ['RIDGE', 1]]);
  });
  it('uses the whole heading when it names no INT or EXT', () => {
    expect(uniqueLocationsOf([{ text: 'Montage' }])).toEqual([['Montage', 1]]);
  });
});
