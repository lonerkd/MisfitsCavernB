import { describe, expect, it } from 'vitest';
import { kindFit, offKind, projectLook, rankReferences } from './look-search';
import { scriptBrief } from './script-brief';
import { looser, readCursor } from './videos';

describe('projectLook', () => {
  it('takes the genre shelf from the brief, and the look from era and tone', () => {
    expect(projectLook({ genre: ['thriller', 'comedy'], tone: 'dark', era: 'period' })).toEqual({ genre: 'thriller film', look: ['period', 'low key'] });
  });
  it('with no genre answered, the whole script’s shelf stands in, never one scene’s', () => {
    expect(projectLook(null, 'horror film')).toEqual({ genre: 'horror film', look: [] });
    expect(projectLook({ genre: 'nope' })).toEqual({ genre: null, look: [] });
  });
});

describe('scene searches start from the project', () => {
  const SCRIPT = `INT. CELLAR - NIGHT

Shadows. Footsteps. She waits, watching the door. Silence.

INT. CELLAR - NIGHT

She hides. Whispers. Footsteps stop.

EXT. MARKET SQUARE - DAY

The vendor grins. A customer stumbles and laughs. Everyone giggles.
`;
  it('a comedy scene in a thriller looks for a thriller’s scene', () => {
    const brief = scriptBrief(SCRIPT, undefined, { genre: ['thriller'], era: 'period' });
    const comedy = brief.scenes[2];
    expect(comedy.mood).toBe('Comedy');
    expect(comedy.queries.films).toMatch(/^thriller film period/);
    expect(comedy.queries.films).not.toMatch(/comedy/);
    expect(comedy.queries.stills).toMatch(/^thriller period/);
    expect(comedy.queries.clips).toMatch(/market square/);
  });
  it('with no brief, every scene shares the script’s main shelf', () => {
    const brief = scriptBrief(SCRIPT);
    const shelves = new Set(brief.scenes.map((s) => s.queries.films.split(' ').slice(0, 2).join(' ')));
    expect(shelves.size).toBe(1);
  });
});

describe('rankReferences', () => {
  const read = (x: { url: string; title: string }) => ({ key: x.url, title: x.title });
  it('drops reactions, reviews and (for clips) trailers, and what is excluded', () => {
    const items = [
      { url: 'a', title: 'Director reacts to the chase' },
      { url: 'b', title: 'The chase scene' },
      { url: 'c', title: 'Official trailer' },
      { url: 'd', title: 'Long take' },
      { url: 'b', title: 'The chase scene' },
      { url: 'e', title: 'Kept already' },
    ];
    expect(rankReferences('clips', items, read, new Set(['e'])).map((x) => x.url)).toEqual(['b', 'd']);
  });
  it('music videos rank the official video first; pictures drop logos and maps', () => {
    expect(kindFit('music-videos', 'Song (Official Video)')).toBeGreaterThan(kindFit('music-videos', 'Song live'));
    expect(offKind('stills', 'City logo.svg')).toBe(true);
    expect(offKind('stills', 'Rainy street at night')).toBe(false);
    expect(offKind('wiki', 'List of reviews')).toBe(false);
  });
});

describe('video paging helpers', () => {
  it('reads a page number or a YouTube token, nothing else', () => {
    expect(readCursor('2')).toBe('2');
    expect(readCursor('CBIQAA')).toBe('CBIQAA');
    expect(readCursor('../etc')).toBeNull();
    expect(readCursor(null)).toBeNull();
  });
  it('loosens a long query a word at a time', () => {
    expect(looser('thriller film period market square')).toEqual(['thriller film period market', 'thriller film period']);
  });
});
