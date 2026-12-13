import { describe, expect, it } from 'vitest';
import { archiveQuery, parseArchive, parseYoutube, videoNotes, youtubeSearchParams } from './videos';

describe('archiveQuery', () => {
  it('films come from the feature-films collection, without the word film narrowing the terms', () => {
    expect(archiveQuery('films', 'horror film kitchen')).toBe('(horror AND kitchen) AND collection:feature_films');
  });
  it('music videos require the kind in the metadata; clips are moving images', () => {
    expect(archiveQuery('music-videos', 'neon night music video')).toContain('(music AND video)');
    expect(archiveQuery('clips', 'dark corridor film scene')).toBe('(dark AND corridor) AND mediatype:movies');
  });
  it('a query of only kind words still searches the collection', () => {
    expect(archiveQuery('films', 'film')).toBe('collection:feature_films');
  });
});

describe('parseArchive', () => {
  it('reads docs into linkable results with thumbnails and credit', () => {
    const out = parseArchive({ response: { docs: [
      { identifier: 'nosferatu-1922', title: 'Nosferatu', creator: 'F. W. Murnau', year: 1922 },
      { identifier: 'bad id with spaces', title: 'Nope' },
      { title: 'No identifier' },
    ] } });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      title: 'Nosferatu', url: 'https://archive.org/details/nosferatu-1922',
      thumbnail: 'https://archive.org/services/img/nosferatu-1922', source: 'Internet Archive', year: 1922,
    });
  });
});

describe('youtube', () => {
  it('music videos and films search their categories', () => {
    expect(youtubeSearchParams('music-videos', 'neon night').videoCategoryId).toBe('10');
    expect(youtubeSearchParams('films', 'horror kitchen').videoCategoryId).toBe('1');
    expect(youtubeSearchParams('clips', 'dark corridor').videoCategoryId).toBeUndefined();
  });
  it('reads items into watch links, refusing malformed ids', () => {
    const out = parseYoutube({ items: [
      { id: { videoId: 'dQw4w9WgXcQ' }, snippet: { title: 'A Song', channelTitle: 'An Artist', publishedAt: '2009-10-25T00:00:00Z', thumbnails: {} } },
      { id: { videoId: 'bad id!' }, snippet: { title: 'Nope' } },
    ] });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', source: 'YouTube', creator: 'An Artist', year: 2009 });
  });
});

describe('videoNotes', () => {
  it('names the kind, the maker and the source', () => {
    const notes = videoNotes(
      { id: 'x', title: 'Nosferatu', url: 'https://archive.org/details/nosferatu-1922', thumbnail: null, source: 'Internet Archive', creator: 'F. W. Murnau', year: 1922 },
      'films',
    );
    expect(notes).toContain('Film: Nosferatu (1922)');
    expect(notes).toContain('Internet Archive');
  });
});
