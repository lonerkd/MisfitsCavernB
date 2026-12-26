import { describe, expect, it } from 'vitest';
import { META_BYTES, unfurled, unfurlMeta } from './meta';

const now = new Date('2026-12-26T10:00:00Z');

describe('unfurlMeta', () => {
  it('keeps the title, site, picture and kind of a page', () => {
    expect(unfurlMeta('https://news.example.com/a', { type: 'page', details: { title: 'The Plus 15', description: 'long text', image: 'https://img.example.com/a.jpg', site: 'City News' } }, now))
      .toEqual({ title: 'The Plus 15', site: 'City News', image: 'https://img.example.com/a.jpg', kind: 'page', fetched_at: now.toISOString() });
  });
  it('names the site from the address when the page does not', () => {
    expect(unfurlMeta('https://www.example.org/x', { type: 'page', details: { title: 'A page', description: null, image: null, site: null } }, now))
      .toMatchObject({ site: 'example.org' });
  });
  it('cuts each field at 300 characters and keeps only an absolute https picture', () => {
    const m = unfurlMeta('https://a.example', { type: 'video', details: { title: 'x'.repeat(400), author: 'Lantern', thumbnail: 'http://img.example.com/a.jpg' } }, now);
    expect('title' in m && m.title?.length).toBe(300);
    expect('image' in m).toBe(false);
  });
  it('drops the picture, then the site, to stay under 4 KB', () => {
    const m = unfurlMeta('https://a.example', { type: 'page', details: { title: 'T', description: null, image: `https://img.example.com/${'p'.repeat(1990)}`, site: 'S' } }, now);
    expect(new TextEncoder().encode(JSON.stringify(m)).length).toBeLessThanOrEqual(META_BYTES);
  });
  it('records a failure as the moment alone', () => {
    expect(unfurlMeta('https://a.example', { type: 'none' }, now)).toEqual({ failed_at: now.toISOString() });
    expect(unfurlMeta('https://a.example', { type: 'board', board: null, pins: [] }, now)).toEqual({ failed_at: now.toISOString() });
  });
});

describe('unfurled', () => {
  it('knows a done or failed unfurl, and nothing else', () => {
    expect(unfurled({ fetched_at: 'x' })).toBe(true);
    expect(unfurled({ failed_at: 'x' })).toBe(true);
    expect(unfurled({})).toBe(false);
    expect(unfurled(null)).toBe(false);
  });
});
