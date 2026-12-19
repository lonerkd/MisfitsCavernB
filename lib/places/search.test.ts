import { describe, expect, it, vi } from 'vitest';
import { GEOAPIFY_ENDPOINT, MAX_PLACES, PlacesError, geoapify, placeCache, placeProvider, placeQuery, readGeoapify } from './search';

const result = (over: object = {}) => ({ place_id: 'abc', name: 'Central Library', formatted: '800 3 St SE, Calgary, AB, Canada', address_line1: 'Central Library', address_line2: '800 3 St SE, Calgary', lat: 51.0451, lon: -114.0573, ...over });

describe('placeQuery', () => {
  it('trims and squeezes spaces, and refuses one character or a very long query', () => {
    expect(placeQuery('  central   library ')).toBe('central library');
    expect(placeQuery('a')).toBeNull();
    expect(placeQuery(null)).toBeNull();
    expect(placeQuery('x'.repeat(201))).toBeNull();
  });
});

describe('readGeoapify', () => {
  it('keeps id, name, address and coordinates', () => {
    expect(readGeoapify({ results: [result()] })).toEqual([{ id: 'abc', name: 'Central Library', address: '800 3 St SE, Calgary, AB, Canada', latitude: 51.0451, longitude: -114.0573 }]);
  });
  it('drops places without an id, off the globe or repeated, and caps the list', () => {
    const many = Array.from({ length: 9 }, (_, i) => result({ place_id: `p${i}` }));
    expect(readGeoapify({ results: [result({ place_id: '' }), result({ place_id: 'x', lat: 95 }), result({ place_id: 'y', lon: 'no' }), ...many] })).toHaveLength(MAX_PLACES);
    expect(readGeoapify({ results: [result(), result()] })).toHaveLength(1);
  });
  it('names a place from its address when it has no name, and survives junk', () => {
    expect(readGeoapify({ results: [result({ name: undefined, address_line1: '800 3 St SE' })] })[0].name).toBe('800 3 St SE');
    expect(readGeoapify(null)).toEqual([]);
    expect(readGeoapify({ results: 'no' })).toEqual([]);
  });
});

describe('geoapify', () => {
  it('asks for five results as JSON, and never puts the key in an error', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ results: [result()] }), { status: 200 }));
    expect(await geoapify('KEY123').search('central library', f as unknown as typeof fetch)).toHaveLength(1);
    const url = new URL((f.mock.calls[0] as unknown as [string])[0]);
    expect(`${url.origin}${url.pathname}`).toBe(GEOAPIFY_ENDPOINT);
    expect(Object.fromEntries(url.searchParams)).toEqual({ text: 'central library', limit: String(MAX_PLACES), format: 'json', apiKey: 'KEY123' });
    const refused = geoapify('KEY123').search('x y', vi.fn(async () => new Response('{}', { status: 401 })) as unknown as typeof fetch);
    await expect(refused).rejects.toThrow(PlacesError);
    await expect(refused).rejects.not.toThrow(/KEY123/);
    await expect(geoapify('KEY123').search('x y', vi.fn(async () => { throw new Error('KEY123 down'); }) as unknown as typeof fetch)).rejects.toThrow(/didn’t answer/);
    await expect(geoapify('K').search('x y', vi.fn(async () => new Response('{}', { status: 429 })) as unknown as typeof fetch)).rejects.toThrow(/today’s limit/);
  });
  it('is the provider only when its key is set', () => {
    expect(placeProvider({})).toBeNull();
    expect(placeProvider({ GEOAPIFY_API_KEY: '  ' })).toBeNull();
    expect(placeProvider({ GEOAPIFY_API_KEY: 'k' })?.name).toBe('geoapify');
  });
});

describe('placeCache', () => {
  it('returns a search within a day, case-blind, and forgets the oldest past its size', () => {
    const c = placeCache(2, 1000);
    c.set('Pier', [], 0);
    expect(c.get('pier', 500)).toEqual([]);
    expect(c.get('pier', 1500)).toBeNull();
    c.set('a', [], 0); c.set('b', [], 0); c.set('c', [], 0);
    expect(c.get('a', 1)).toBeNull();
    expect(c.get('c', 1)).toEqual([]);
  });
});
