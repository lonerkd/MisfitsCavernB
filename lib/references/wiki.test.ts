import { describe, expect, it } from 'vitest';
import { articleNotes, commonsSearchUrl, readCommons, readWikipedia, wikipediaSearchUrl } from './wiki';

describe('readCommons', () => {
  it('reads files in search order with their creator, Wikimedia hosts only', () => {
    const { results, more } = readCommons({ continue: { gsroffset: 24 }, query: { pages: [
      { pageid: 2, index: 2, title: 'File:B.jpg', imageinfo: [{ thumburl: 'https://upload.wikimedia.org/t/b.jpg', url: 'https://upload.wikimedia.org/b.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:B.jpg', extmetadata: { Artist: { value: '<a href="x">Ann</a>' } } }] },
      { pageid: 1, index: 1, title: 'File:A night.png', imageinfo: [{ thumburl: 'https://upload.wikimedia.org/t/a.png', url: 'https://upload.wikimedia.org/a.png' }] },
      { pageid: 3, index: 3, title: 'File:C.jpg', imageinfo: [{ thumburl: 'https://evil.example/c.jpg', url: 'https://evil.example/c.jpg' }] },
    ] } });
    expect(more).toBe(true);
    expect(results.map((r) => r.title)).toEqual(['A night', 'B']);
    expect(results[1]).toMatchObject({ creator: 'Ann', source: 'Wikimedia Commons', sourceUrl: 'https://commons.wikimedia.org/wiki/File:B.jpg' });
  });
  it('asks for bitmaps only, by page', () => {
    expect(commonsSearchUrl('rain', 2)).toContain('gsroffset=24');
    expect(new URL(commonsSearchUrl('rain', 1)).searchParams.get('gsrsearch')).toBe('rain filetype:bitmap');
  });
});

describe('readWikipedia', () => {
  it('reads articles in search order with their first lines and picture', () => {
    const { results, more } = readWikipedia({ query: { pages: [
      { pageid: 5, index: 2, title: 'Film noir', extract: 'Film noir is a style.', fullurl: 'https://en.wikipedia.org/wiki/Film_noir', thumbnail: { source: 'https://upload.wikimedia.org/n.jpg' } },
      { pageid: 4, index: 1, title: 'Los Angeles', fullurl: 'https://en.wikipedia.org/wiki/Los_Angeles' },
      { pageid: 6, index: 3, title: 'Bad', fullurl: 'https://evil.example/wiki/Bad' },
    ] } });
    expect(more).toBe(false);
    expect(results.map((r) => r.title)).toEqual(['Los Angeles', 'Film noir']);
    expect(results[1].thumbnail).toBe('https://upload.wikimedia.org/n.jpg');
    expect(articleNotes(results[1])).toBe('Film noir is a style.\n\nFrom Wikipedia: https://en.wikipedia.org/wiki/Film_noir');
  });
  it('pages twelve at a time', () => {
    expect(wikipediaSearchUrl('noir', 3)).toContain('gsroffset=24');
  });
});
