import { describe, expect, it, vi } from 'vitest';
import { linkDetails, type LinkDeps } from './link-details';
import { fetchPublicPage } from './safe-fetch';

const deps = (over: Partial<LinkDeps> = {}): LinkDeps => ({ fetchText: vi.fn(async () => null), fetchPage: vi.fn(async () => null), ...over });

describe('linkDetails', () => {
  it('reads a video from its oEmbed answer', async () => {
    const d = deps({ fetchText: vi.fn(async () => JSON.stringify({ title: 'Harbour at night', author_name: 'Lantern Films', thumbnail_url: 'https://i.ytimg.com/x.jpg' })) });
    const r = await linkDetails('https://www.youtube.com/watch?v=dQw4w9WgXcQ', d);
    expect(r.type).toBe('video');
    expect(r.type === 'video' && r.details.title).toBe('Harbour at night');
    expect(d.fetchPage).not.toHaveBeenCalled();
  });

  it('reads a Wikipedia article from its summary', async () => {
    const d = deps({ fetchText: vi.fn(async () => JSON.stringify({ title: 'Calgary', extract: 'A city in Alberta.', type: 'standard' })) });
    const r = await linkDetails('https://en.wikipedia.org/wiki/Calgary', d);
    expect(r).toMatchObject({ type: 'page', details: { title: 'Calgary' } });
  });

  it('reads any other page from its own meta, asked for over https', async () => {
    const fetchPage = vi.fn(async (url: string) => ({ url, html: '<html><head><title>The Plus 15</title><meta property="og:site_name" content="City News"></head></html>' }));
    const r = await linkDetails('http://news.example.com/plus-15', deps({ fetchPage }));
    expect(fetchPage).toHaveBeenCalledWith('https://news.example.com/plus-15');
    expect(r).toMatchObject({ type: 'page', details: { title: 'The Plus 15', site: 'City News' } });
  });

  it('says a private board answered nothing', async () => {
    const r = await linkDetails('https://www.pinterest.com/someone/moodboard/', deps());
    expect(r).toMatchObject({ type: 'board', board: null, pins: [] });
  });

  it('gives nothing for a page that is not there or not a page', async () => {
    expect(await linkDetails('https://example.com/file.zip', deps())).toEqual({ type: 'none' });
  });

  it('refuses an internal address through the guarded fetcher', async () => {
    const fetcher = vi.fn();
    const page = await fetchPublicPage('https://internal.example/', { userAgent: 'test', fetcher, resolve: (async () => [{ address: '10.0.0.5', family: 4 }]) as never });
    expect(page).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
