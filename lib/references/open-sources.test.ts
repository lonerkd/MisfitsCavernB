import { describe, expect, it } from 'vitest';
import { articUrl, openNotes, readArtic, readOpenLibrary } from './open-sources';

describe('Open Library', () => {
  it('reads works with their cover, authors and year', () => {
    const [b] = readOpenLibrary({ docs: [
      { key: '/works/OL123W', title: 'The Long Goodbye', author_name: ['Raymond Chandler'], first_publish_year: 1953, cover_i: 42 },
      { key: '/authors/OL1A', title: 'Not a work' },
    ] });
    expect(b).toEqual({ id: 'ol:OL123W', title: 'The Long Goodbye', creator: 'Raymond Chandler', year: '1953', thumbnail: 'https://covers.openlibrary.org/b/id/42-M.jpg', url: 'https://openlibrary.org/works/OL123W', source: 'Open Library' });
    expect(openNotes(b)).toBe('By Raymond Chandler, 1953\nFrom Open Library: https://openlibrary.org/works/OL123W');
  });
});

describe('the Art Institute of Chicago', () => {
  it('keeps only public-domain works with a picture', () => {
    const results = readArtic({ data: [
      { id: 1, title: 'Nighthawks', artist_title: 'Edward Hopper', date_display: '1942', image_id: '831a05de-d3f6-f4fa-a460-23008dd58dda', is_public_domain: true },
      { id: 2, title: 'Still in copyright', image_id: 'abcdef12', is_public_domain: false },
      { id: 3, title: 'No picture', is_public_domain: true },
    ] });
    expect(results.map((r) => r.title)).toEqual(['Nighthawks']);
    expect(results[0].thumbnail).toBe('https://www.artic.edu/iiif/2/831a05de-d3f6-f4fa-a460-23008dd58dda/full/400,/0/default.jpg');
    expect(openNotes(results[0])).toContain('public domain, CC0');
  });
  it('asks for public-domain works only', () => {
    expect(new URL(articUrl('night')).searchParams.get('query[term][is_public_domain]')).toBe('true');
  });
});
