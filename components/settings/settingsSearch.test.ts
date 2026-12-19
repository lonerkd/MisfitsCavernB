import { describe, expect, it } from 'vitest';
import React from 'react';
import { elementSearchText, matchesQuery, normaliseQuery } from './settingsSearch';

describe('settings search matching', () => {
  it('an empty query matches everything', () => {
    expect(matchesQuery('', 'Island size')).toBe(true);
    expect(matchesQuery('   ', 'Island size')).toBe(true);
  });
  it('every word must appear, across label and hint', () => {
    expect(matchesQuery('island size', 'Island size', 'How big the island is')).toBe(true);
    expect(matchesQuery('island grain', 'Island size', 'How big the island is')).toBe(false);
    expect(matchesQuery('GRAIN', 'Film grain')).toBe(true);
  });
  it('keywords carry the words people actually type', () => {
    expect(matchesQuery('reset defaults', 'House defaults', undefined, 'reset cursor grain island')).toBe(true);
  });
  it('normalises spacing and case', () => {
    expect(normaliseQuery('  Caps   LOCK ')).toBe('caps lock');
  });
});

describe('elementSearchText', () => {
  it('reads label/hint props and nested plain text', () => {
    const el = React.createElement('div', { label: 'Island size', hint: 'How big' },
      React.createElement('span', null, 'Theme'));
    const text = elementSearchText(el);
    expect(matchesQuery('island', text)).toBe(true);
    expect(matchesQuery('theme', text)).toBe(true);
    expect(matchesQuery('password', text)).toBe(false);
  });
  it('survives junk', () => {
    expect(elementSearchText(null)).toBe('');
    expect(elementSearchText([null, false, 'x'])).toContain('x');
  });
});
