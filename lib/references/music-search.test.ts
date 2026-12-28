import { describe, expect, it } from 'vitest';
import { musicQueries, musicQuery, projectSound } from './music-search';
import { scriptBrief } from './script-brief';

const SPOKEN_WORDS = /\b(comedy|stand-?up|podcast|special|radio)\b/i;

describe('projectSound', () => {
  it('reads genre, tone, era and music use from the brief', () => {
    const sound = projectSound({ genre: ['comedy', 'crime'], tone: 'satirical', era: 'period', music: 'licensed' }, 'Comedy');
    expect(sound.style).toEqual(['quirky', 'whimsical', 'noir jazz', 'period']);
    expect(sound.use).toBe('licensed');
    expect(sound.topMood).toBe('Comedy');
  });
  it('is a plain score with no brief, and ignores what it does not know', () => {
    expect(projectSound(null)).toEqual({ style: [], use: 'score', topMood: null });
    expect(projectSound({ genre: 'nope', tone: 7 }, 'Unheard')).toEqual({ style: [], use: 'score', topMood: null });
  });
});

describe('musicQueries', () => {
  it('a comedy scene asks for comic music, never for comedy itself', () => {
    const sound = projectSound({ genre: ['comedy'], tone: 'light' }, 'Comedy');
    for (const q of musicQueries(sound, 'Comedy')) {
      expect(q).not.toMatch(SPOKEN_WORDS);
      expect(q).toMatch(/score|soundtrack|instrumental/);
    }
    expect(musicQuery(sound, 'Comedy')).toBe('whimsical playful pizzicato light film score');
  });

  it('every scene starts from the project: a thriller scene that reads as comedy still carries the thriller', () => {
    const sound = projectSound({ genre: ['thriller'], tone: 'dark' }, 'Suspense');
    expect(musicQuery(sound, 'Comedy')).toMatch(/dark/);
    expect(musicQueries(sound, 'Comedy').some((q) => /tense/.test(q))).toBe(true);
    // The project's own mood anchors one phrasing.
    expect(musicQueries(sound, 'Comedy').some((q) => /\btense\b.*pizzicato|pizzicato.*\btense\b/.test(q) || /^dark tense/.test(q))).toBe(true);
  });

  it('asking again moves to the next phrasing, and wraps', () => {
    const sound = projectSound({ genre: ['drama'] }, 'Grief');
    const all = musicQueries(sound, 'Grief');
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBeGreaterThanOrEqual(4);
    expect(musicQuery(sound, 'Grief', 1)).not.toBe(musicQuery(sound, 'Grief', 0));
    expect(musicQuery(sound, 'Grief', all.length)).toBe(all[0]);
  });

  it('the music use sets the ending: library music asks for instrumentals', () => {
    const sound = projectSound({ music: 'library' });
    expect(musicQueries(sound, 'Dread').every((q) => /instrumental|production music/.test(q))).toBe(true);
  });

  it('queries stay short', () => {
    const sound = projectSound({ genre: ['comedy', 'crime', 'family', 'fantasy'], tone: 'satirical', era: 'future' }, 'Wonder');
    for (const q of musicQueries(sound, 'Action')) expect(q.split(' ').length).toBeLessThanOrEqual(7);
  });
});

describe('scriptBrief with the project brief', () => {
  const SCRIPT = `EXT. MARKET SQUARE - MORNING

The vendor grins. A customer stumbles and laughs. Everyone giggles at the awkward moment.

INT. CELLAR - NIGHT

Blood on the floor. A scream. Shadows.
`;
  it('the scene music search no longer names the scene as its own film, or its place, time and sounds', () => {
    const brief = scriptBrief(SCRIPT, undefined, { genre: ['horror'], tone: 'dark' });
    const comedy = brief.scenes[0];
    expect(comedy.mood).toBe('Comedy');
    expect(comedy.queries.music).not.toMatch(SPOKEN_WORDS);
    expect(comedy.queries.music).not.toMatch(/market|square|dawn|morning/);
    expect(comedy.queries.music).toMatch(/dark|eerie/);
    expect(brief.sound.style).toEqual(['dark', 'eerie']);
  });
});
