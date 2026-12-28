import { describe, expect, it } from 'vitest';
import { appleSearchUrl, dedupeTracks, readApple, readDeezer, spotifySearchLink } from './catalogue';

describe('readApple', () => {
  it('keeps songs with a title and artist, at a larger artwork size, https only', () => {
    const tracks = readApple({ results: [
      { kind: 'song', trackId: 1, trackName: 'Nocturne', artistName: 'A', collectionName: 'B', artworkUrl100: 'https://is1-ssl.mzstatic.com/x/100x100bb.jpg', previewUrl: 'https://audio-ssl.itunes.apple.com/p.m4a', trackViewUrl: 'https://music.apple.com/s/1', trackTimeMillis: 61000 },
      { kind: 'music-video', trackId: 2, trackName: 'V', artistName: 'A' },
      { kind: 'song', trackId: 3, trackName: 'Evil', artistName: 'C', previewUrl: 'http://evil.example/p.m4a', artworkUrl100: 'https://evil.example/a.jpg' },
    ] });
    expect(tracks).toHaveLength(2);
    expect(tracks[0]).toMatchObject({ id: 'apple:1', artwork: 'https://is1-ssl.mzstatic.com/x/300x300bb.jpg', durationMs: 61000, source: 'apple' });
    expect(tracks[1]).toMatchObject({ previewUrl: null, artwork: null });
  });
  it('is empty for an answer that is not one', () => {
    expect(readApple(null)).toEqual([]);
    expect(readApple({ results: 'x' })).toEqual([]);
  });
});

describe('readDeezer', () => {
  it('reads Deezer tracks with seconds made milliseconds', () => {
    const [t] = readDeezer({ data: [{ type: 'track', id: 9, title: 'Rain', duration: 200, preview: 'https://cdnt-preview.dzcdn.net/p.mp3', link: 'https://www.deezer.com/track/9', artist: { name: 'D' }, album: { title: 'E', cover_medium: 'https://e-cdns-images.dzcdn.net/c.jpg' } }] });
    expect(t).toMatchObject({ id: 'deezer:9', durationMs: 200000, previewUrl: 'https://cdnt-preview.dzcdn.net/p.mp3', source: 'deezer' });
  });
});

describe('the rest', () => {
  it('shows a remaster of the same song once', () => {
    const base = { album: null, artwork: null, previewUrl: null, pageUrl: null, durationMs: null, source: 'apple' as const };
    expect(dedupeTracks([
      { ...base, id: '1', title: 'Song', artist: 'X' },
      { ...base, id: '2', title: 'Song (2011 Remaster)', artist: 'X' },
      { ...base, id: '3', title: 'Song', artist: 'Y' },
    ]).map((t) => t.id)).toEqual(['1', '3']);
  });
  it('builds the fixed search addresses', () => {
    expect(appleSearchUrl('a b')).toBe('https://itunes.apple.com/search?term=a+b&media=music&entity=song&limit=20');
    expect(spotifySearchLink({ title: 'Song', artist: 'X Y' })).toBe('https://open.spotify.com/search/Song%20X%20Y');
  });
});

describe('rankCatalogue', () => {
  it('reads Apple’s genre, drops comedy and spoken word, and puts soundtracks first', async () => {
    const { rankCatalogue } = await import('./catalogue');
    const tracks = readApple({ results: [
      { kind: 'song', trackId: 1, trackName: 'The News', artistName: 'Comic', collectionName: 'Live', primaryGenreName: 'Comedy' },
      { kind: 'song', trackId: 2, trackName: 'Pop', artistName: 'P', collectionName: 'Hits', primaryGenreName: 'Pop' },
      { kind: 'song', trackId: 3, trackName: 'Cue', artistName: 'C', collectionName: 'Film', primaryGenreName: 'Soundtrack' },
    ] });
    expect(tracks[0].genre).toBe('Comedy');
    expect(rankCatalogue(tracks).map((t) => t.id)).toEqual(['apple:3', 'apple:2']);
  });
});
