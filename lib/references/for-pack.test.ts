import { describe, expect, it } from 'vitest';
import { ALL_MODES, findHref, formOf, modesFor, paletteModesFor } from './for-pack';

describe('references that fit the form', () => {
  it('reads the form from the format’s words', () => {
    expect(formOf('Feature')).toBe('film');
    expect(formOf('Short Film')).toBe('film');
    expect(formOf('Music Video')).toBe('film');
    expect(formOf('Music')).toBe('music');
    expect(formOf('Novel')).toBe('book');
    expect(formOf('Brand design')).toBe('design');
    expect(formOf('Video Game')).toBe('game');
    expect(formOf('Podcast')).toBe('audio');
    expect(formOf('Blog / Newsletter')).toBe('writing');
    expect(formOf(null)).toBe('other');
  });
  it('leads with the form’s own searches and keeps every search', () => {
    expect(modesFor('Feature')[0]).toBe('films');
    expect(modesFor('Novel')[0]).toBe('books');
    expect(modesFor('Illustration')[0]).toBe('art');
    for (const f of ['Feature', 'Novel', 'Music', null]) expect([...modesFor(f)].sort()).toEqual([...ALL_MODES].sort());
    expect(paletteModesFor('Novel')).toEqual(['books', 'wiki', 'art']);
  });
  it('opens Library › Find on the search with the words', () => {
    expect(findHref('books', ' The Long Goodbye ')).toBe('/studio?tab=library&section=find&find=books&q=The+Long+Goodbye');
  });
});
