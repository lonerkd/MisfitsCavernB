import { describe, expect, it } from 'vitest';
import { FORM_WORDS, formOf, writeHint } from './forms';

describe('the creative forms', () => {
  it('reads every pack the suite ships as a known form, not "other"', () => {
    for (const name of ['Music', 'Book', 'Design', 'YouTube', 'Blog / Newsletter', 'Podcast', 'Advertising', 'Copywriting', 'Video Game', 'Feature', 'Short Film', 'Documentary', 'Series']) {
      expect(formOf(name), name).not.toBe('other');
    }
    expect(formOf('Notes')).toBe('other');
  });

  it('says what the palette opens: the screenplay editor for a screenplay, what the pack writes otherwise', () => {
    expect(writeHint('Feature')).toBe('Screenplay editor');
    expect(writeHint(undefined)).toBe('Screenplay editor');
    expect(writeHint('Music')).toBe(`Write ${FORM_WORDS.music.whole}`);
    expect(writeHint('Podcast')).toBe('Write the episode');
  });
});
