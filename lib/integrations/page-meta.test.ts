import { describe, expect, it } from 'vitest';
import { absoluteHttps, isPinterestPin, pinFromPage, readPageMeta, readWikipediaSummary, wikipediaSummaryUrl } from './page-meta';

describe('readPageMeta', () => {
  it('prefers the Open Graph card, decodes entities and resolves the picture', () => {
    const html = `<html><head><title>Fallback</title>
      <meta property="og:title" content="Rain &amp; Neon: a night shoot" />
      <meta name="description" content="Plain description">
      <meta property="og:description" content="How we lit the street &#8212; one lamp.">
      <meta property="og:image" content="/img/still.jpg">
      <meta property="og:site_name" content="The Journal"></head><body><meta property="og:title" content="Body"></body></html>`;
    expect(readPageMeta(html, 'https://example.com/story')).toEqual({
      title: 'Rain & Neon: a night shoot',
      description: 'How we lit the street — one lamp.',
      image: 'https://example.com/img/still.jpg',
      site: 'The Journal',
    });
  });
  it('falls back to the title tag and the host, and to nothing without a title', () => {
    expect(readPageMeta('<head><title> A page </title></head>', 'https://www.site.test/x')).toEqual({ title: 'A page', description: null, image: null, site: 'site.test' });
    expect(readPageMeta('<head></head>', 'https://site.test')).toBeNull();
  });
  it('never keeps a picture that is not https', () => {
    expect(absoluteHttps('http://x.test/a.jpg', 'https://x.test')).toBeNull();
    expect(absoluteHttps('javascript:alert(1)', 'https://x.test')).toBeNull();
  });
});

describe('Wikipedia links', () => {
  it('reads an article link as its summary address, any language', () => {
    expect(wikipediaSummaryUrl('https://en.wikipedia.org/wiki/Film_noir')).toBe('https://en.wikipedia.org/api/rest_v1/page/summary/Film_noir');
    // A bare % in the title is read as written, not as a broken escape.
    expect(wikipediaSummaryUrl('https://en.wikipedia.org/wiki/100%_Pure')).toBe('https://en.wikipedia.org/api/rest_v1/page/summary/100%25_Pure');
    expect(wikipediaSummaryUrl('https://fr.m.wikipedia.org/wiki/Cin%C3%A9ma')).toBe('https://fr.wikipedia.org/api/rest_v1/page/summary/Cin%C3%A9ma');
    expect(wikipediaSummaryUrl('https://en.wikipedia.org/w/index.php?title=X')).toBeNull();
    expect(wikipediaSummaryUrl('https://wikipedia.org.evil.test/wiki/X')).toBeNull();
    // An edition outside the fixed list is read as an ordinary page, not asked for here.
    expect(wikipediaSummaryUrl('https://zzz.wikipedia.org/wiki/X')).toBeNull();
  });
  it('reads a summary', () => {
    expect(readWikipediaSummary({ type: 'standard', title: 'Film noir', extract: 'A style.', thumbnail: { source: 'https://upload.wikimedia.org/n.jpg' } }))
      .toEqual({ title: 'Film noir', description: 'A style.', image: 'https://upload.wikimedia.org/n.jpg', site: 'Wikipedia' });
  });
});

describe('Pinterest pins', () => {
  it('knows a pin from a board', () => {
    expect(isPinterestPin('https://www.pinterest.com/pin/123456/')).toBe(true);
    expect(isPinterestPin('https://pin.it/abc123')).toBe(true);
    expect(isPinterestPin('https://www.pinterest.com/user/board/')).toBe(false);
  });
  it('keeps the pin as its picture at Pinterest’s own size', () => {
    expect(pinFromPage({ title: 'Neon street', description: null, image: 'https://i.pinimg.com/originals/aa/b.jpg', site: 'Pinterest' }, 'https://www.pinterest.com/pin/1/'))
      .toEqual({ title: 'Neon street', pinUrl: 'https://www.pinterest.com/pin/1/', imageUrl: 'https://i.pinimg.com/564x/aa/b.jpg' });
    expect(pinFromPage({ title: 'x', description: null, image: 'https://evil.test/a.jpg', site: null }, 'https://www.pinterest.com/pin/1/')).toBeNull();
  });
});
