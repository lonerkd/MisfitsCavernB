import { describe, it, expect } from 'vitest';
import { showcasePhotos, type ShowcaseRow } from './feed';

const row = (over: Partial<ShowcaseRow>): ShowcaseRow => ({
  media_id: 'm1', kind: 'image', title: 'Frame', project_title: 'Film',
  share_token: 'tok', storage_path: 'a/b.jpg', external_url: '', ...over,
});

describe('showcasePhotos', () => {
  it('serves stored images through the permalink and links to the lookbook', () => {
    expect(showcasePhotos([row({})])).toEqual([
      { id: 'm1', imageUrl: '/m/m1', title: 'Frame', caption: 'Film', href: '/shared/tok' },
    ]);
  });

  it('uses the external image when nothing is stored, and the project title when untitled', () => {
    const [photo] = showcasePhotos([row({ storage_path: '', external_url: 'https://example.com/a.jpg', title: '' })]);
    expect(photo.imageUrl).toBe('https://example.com/a.jpg');
    expect(photo.title).toBe('Film');
  });

  it('shows a video only when it has a thumbnail', () => {
    const photos = showcasePhotos([
      row({ media_id: 'v1', kind: 'video', storage_path: '', external_url: 'https://www.youtube.com/watch?v=abc123XYZ09' }),
      row({ media_id: 'v2', kind: 'video', storage_path: '', external_url: 'https://example.com/clip.mp4' }),
    ]);
    expect(photos.map((p) => p.id)).toEqual(['v1']);
    expect(photos[0].imageUrl).toContain('abc123XYZ09');
  });

  it('is empty for no rows, so the page can say so plainly', () => {
    expect(showcasePhotos(null)).toEqual([]);
    expect(showcasePhotos([])).toEqual([]);
  });
});
