import { describe, expect, it, vi } from 'vitest';
import { MAX_PHOTOS, USER_AGENT, aboutPlace, isCoordinatePair, readCommons, readDetails, readWikidata } from './about';

const page = (n: number, over: object = {}) => ({
  index: n, title: `File:P${n}.jpg`,
  imageinfo: [{ thumburl: `https://upload.wikimedia.org/t/P${n}.jpg`, descriptionurl: `https://commons.wikimedia.org/wiki/File:P${n}.jpg`, mime: 'image/jpeg',
    extmetadata: { Artist: { value: '<a href="x">Ana &amp; Bo</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }],
  ...over,
});

describe('readCommons', () => {
  it('keeps thumbnail, page, a plain-text author and the licence, in search order', () => {
    expect(readCommons({ query: { pages: [page(2), page(1)] } })).toEqual([
      { thumb: 'https://upload.wikimedia.org/t/P1.jpg', page: 'https://commons.wikimedia.org/wiki/File:P1.jpg', credit: 'Ana & Bo', license: 'CC BY-SA 4.0' },
      { thumb: 'https://upload.wikimedia.org/t/P2.jpg', page: 'https://commons.wikimedia.org/wiki/File:P2.jpg', credit: 'Ana & Bo', license: 'CC BY-SA 4.0' },
    ]);
  });
  it('drops files without a thumbnail, non-photos and unsafe links, and caps the list', () => {
    const many = Array.from({ length: 12 }, (_, i) => page(i));
    expect(readCommons({ query: { pages: many } })).toHaveLength(MAX_PHOTOS);
    expect(readCommons({ query: { pages: [page(1, { imageinfo: [{ thumburl: 'javascript:alert(1)', descriptionurl: 'https://x' }] })] } })).toEqual([]);
    expect(readCommons({ query: { pages: [page(1, { imageinfo: [{ ...page(1).imageinfo[0], mime: 'application/pdf' }] })] } })).toEqual([]);
    expect(readCommons(null)).toEqual([]);
  });
  it('decodes each entity once, so an escaped entity stays as text', () => {
    const meta = { Artist: { value: 'Ana &amp;quot;Bo&amp;quot; &quot;C&quot;' }, LicenseShortName: { value: 'CC0' } };
    expect(readCommons({ query: { pages: [page(1, { imageinfo: [{ ...page(1).imageinfo[0], extmetadata: meta }] })] } })[0].credit).toBe('Ana &quot;Bo&quot; "C"');
  });
  it('says who and what licence even when Commons leaves them out', () => {
    expect(readCommons({ query: { pages: [page(1, { imageinfo: [{ ...page(1).imageinfo[0], extmetadata: {} }] })] } })[0]).toMatchObject({ credit: 'Unknown author', license: 'see the file page' });
  });
});

describe('readDetails', () => {
  it('reads hours, website, phone and the Wikidata link from the OpenStreetMap tags', () => {
    const body = { features: [{ properties: { datasource: { raw: { opening_hours: 'Mo-Fr 09:00-17:00', website: 'https://library.example', phone: '+1 403 555 0100', wikidata: 'Q42' } } } }] };
    expect(readDetails(body)).toEqual({ hours: 'Mo-Fr 09:00-17:00', website: 'https://library.example/', phone: '+1 403 555 0100', wikidata: 'Q42' });
  });
  it('refuses a website that is not a web address and a malformed Wikidata id', () => {
    const body = { features: [{ properties: { datasource: { raw: { website: 'javascript:x', wikidata: 'Q42; drop' } } } }] };
    expect(readDetails(body)).toEqual({ hours: null, website: null, phone: null, wikidata: null });
    expect(readDetails(null)).toEqual({ hours: null, website: null, phone: null, wikidata: null });
  });
});

describe('readWikidata', () => {
  it('reads the English description and the image file', () => {
    const body = { entities: { Q42: { descriptions: { en: { value: 'public library in Calgary' } }, claims: { P18: [{ mainsnak: { datavalue: { value: 'Library.jpg' } } }] } } } };
    expect(readWikidata(body, 'Q42')).toEqual({ description: 'public library in Calgary', image: 'Library.jpg' });
    expect(readWikidata({}, 'Q42')).toEqual({ description: null, image: null });
  });
});

describe('aboutPlace', () => {
  it('puts the Wikidata image first, adds the details, and asks each service with a User-Agent', async () => {
    const f = vi.fn(async (url: string) => {
      if (url.includes('generator=geosearch')) return new Response(JSON.stringify({ query: { pages: [page(1)] } }));
      if (url.includes('place-details')) return new Response(JSON.stringify({ features: [{ properties: { datasource: { raw: { wikidata: 'Q42', phone: '1' } } } }] }));
      if (url.includes('Special:EntityData/Q42')) return new Response(JSON.stringify({ entities: { Q42: { descriptions: { en: { value: 'a library' } }, claims: { P18: [{ mainsnak: { datavalue: { value: 'Lead.jpg' } } }] } } } }));
      if (url.includes('titles=File%3ALead.jpg')) return new Response(JSON.stringify({ query: { pages: [page(9)] } }));
      return new Response('{}', { status: 404 });
    });
    const about = await aboutPlace(51.04, -114.05, { geoapifyKey: 'K', fetchImpl: f as unknown as typeof fetch });
    expect(about.photos.map((p) => p.page)).toEqual(['https://commons.wikimedia.org/wiki/File:P9.jpg', 'https://commons.wikimedia.org/wiki/File:P1.jpg']);
    expect(about).toMatchObject({ description: 'a library', phone: '1', hours: null, website: null });
    for (const call of f.mock.calls as unknown as [string, RequestInit][]) expect((call[1].headers as Record<string, string>)['User-Agent']).toBe(USER_AGENT);
  });
  it('still answers with photos when details are not set up, and with nothing when every service is down', async () => {
    const photosOnly = vi.fn(async () => new Response(JSON.stringify({ query: { pages: [page(1)] } })));
    const a = await aboutPlace(1, 1, { fetchImpl: photosOnly as unknown as typeof fetch });
    expect(a.photos).toHaveLength(1);
    expect(photosOnly).toHaveBeenCalledTimes(1);
    const down = vi.fn(async () => { throw new Error('down'); });
    expect(await aboutPlace(1, 1, { geoapifyKey: 'K', fetchImpl: down as unknown as typeof fetch })).toEqual({ photos: [], description: null, hours: null, website: null, phone: null });
  });
  it('checks coordinates', () => {
    expect(isCoordinatePair(51, -114)).toBe(true);
    expect(isCoordinatePair(91, 0)).toBe(false);
    expect(isCoordinatePair(NaN, 0)).toBe(false);
  });
});
