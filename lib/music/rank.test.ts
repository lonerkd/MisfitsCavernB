import { describe, expect, it } from 'vitest';
import { isSpoken, rankMusic, scoreFit } from './rank';

describe('isSpoken', () => {
  it('drops stand-up, radio stories and podcasts', () => {
    expect(isSpoken({ title: 'Opening bit', album: 'Comedy Central Special', artist: 'A Comic' })).toBe(true);
    expect(isSpoken({ title: 'The News', album: 'Live at the Club', artist: 'Someone', genre: 'Comedy' })).toBe(true);
    expect(isSpoken({ title: 'Episode 12: The Turkey', album: 'A Show', artist: 'Host' })).toBe(true);
    expect(isSpoken({ title: 'A story about a turkey', album: 'Holiday Pack', artist: 'Storyteller', durationMs: 19 * 60_000 })).toBe(true);
    expect(isSpoken({ title: 'Chapter 3', album: 'Book', artist: 'Narrator', genre: 'Audiobooks' })).toBe(true);
  });
  it('keeps music, including a score whose title happens to say comedy', () => {
    expect(isSpoken({ title: 'A Comedy of Errors', album: 'The Play (Original Score)', artist: 'Composer' })).toBe(false);
    expect(isSpoken({ title: 'Nocturne', album: 'Piano Works', artist: 'Pianist', durationMs: 4 * 60_000 })).toBe(false);
    expect(isSpoken({ title: 'Drift', album: 'Long Ambient', artist: 'X', durationMs: 20 * 60_000 })).toBe(false);
  });
});

describe('scoreFit', () => {
  it('a soundtrack beats an instrumental beats a plain song', () => {
    const ost = scoreFit({ title: 'Main Title', album: 'Film (Original Motion Picture Soundtrack)' });
    const inst = scoreFit({ title: 'Theme for strings', album: 'Pieces' });
    const song = scoreFit({ title: 'Love you', album: 'Hits' });
    expect(ost).toBeGreaterThan(inst);
    expect(inst).toBeGreaterThan(song);
    expect(scoreFit({ title: 'X', genre: 'Soundtrack' })).toBeGreaterThan(song);
  });
});

describe('rankMusic', () => {
  type T = { k: string; t: string; a?: string; al?: string };
  const read = (x: T) => ({ key: x.k, title: x.t, artist: x.a, album: x.al });
  it('filters, leaves out what is excluded, folds repeats and ranks score first', () => {
    const items: T[] = [
      { k: '1', t: 'Pop song', a: 'P' },
      { k: '2', t: 'The News', a: 'Comic', al: 'Stand-Up Special' },
      { k: '3', t: 'Cue', a: 'C', al: 'Film (Original Score)' },
      { k: '4', t: 'Saved one', a: 'S', al: 'Soundtrack' },
      { k: '5', t: 'Cue - Remastered', a: 'C', al: 'Film (Original Score)' },
    ];
    expect(rankMusic(items, read, new Set(['4'])).map((x) => x.k)).toEqual(['3', '1']);
  });
});
