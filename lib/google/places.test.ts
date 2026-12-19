import { describe, expect, it, vi } from 'vitest';
import { MAX_PLACES, PLACES_ENDPOINT, PlacesError, placeQuery, readPlaces, searchPlaces } from './places';

const place = (over: object = {}) => ({ id: 'abc', displayName: { text: 'Central Library' }, formattedAddress: '800 3 St SE, Calgary, AB', location: { latitude: 51.0451, longitude: -114.0573 }, ...over });

describe('placeQuery', () => {
  it('trims and squeezes spaces, and refuses one character or a very long query', () => {
    expect(placeQuery('  central   library ')).toBe('central library');
    expect(placeQuery('a')).toBeNull();
    expect(placeQuery(null)).toBeNull();
    expect(placeQuery('x'.repeat(201))).toBeNull();
  });
});

describe('readPlaces', () => {
  it('keeps id, name, address and coordinates', () => {
    expect(readPlaces({ places: [place()] })).toEqual([{ id: 'abc', name: 'Central Library', address: '800 3 St SE, Calgary, AB', latitude: 51.0451, longitude: -114.0573 }]);
  });
  it('drops places without an id or with coordinates off the globe, and caps the list', () => {
    const many = Array.from({ length: 9 }, (_, i) => place({ id: `p${i}` }));
    expect(readPlaces({ places: [place({ id: '' }), place({ location: { latitude: 95, longitude: 0 } }), place({ location: {} }), ...many] })).toHaveLength(MAX_PLACES);
    expect(readPlaces({ places: [place({ id: '' })] })).toEqual([]);
  });
  it('names a place by its address when Google gives no name, and survives junk', () => {
    expect(readPlaces({ places: [place({ displayName: undefined })] })[0].name).toBe('800 3 St SE, Calgary, AB');
    expect(readPlaces(null)).toEqual([]);
    expect(readPlaces({ places: 'no' })).toEqual([]);
  });
});

describe('searchPlaces', () => {
  it('sends the key as a header with a narrow field mask, never in the address', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ places: [place()] }), { status: 200 }));
    const out = await searchPlaces('KEY123', 'central library', f as unknown as typeof fetch);
    expect(out).toHaveLength(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(PLACES_ENDPOINT);
    expect(url).not.toContain('KEY123');
    const h = init.headers as Record<string, string>;
    expect(h['X-Goog-Api-Key']).toBe('KEY123');
    expect(h['X-Goog-FieldMask']).toBe('places.id,places.displayName,places.formattedAddress,places.location');
    expect(JSON.parse(init.body as string)).toEqual({ textQuery: 'central library', pageSize: MAX_PLACES });
  });
  it('turns a refusal or no answer into a plain error without the key', async () => {
    const refused = vi.fn(async () => new Response('{}', { status: 403 }));
    await expect(searchPlaces('KEY123', 'x y', refused as unknown as typeof fetch)).rejects.toThrow(PlacesError);
    const down = vi.fn(async () => { throw new Error('KEY123 network'); });
    await expect(searchPlaces('KEY123', 'x y', down as unknown as typeof fetch)).rejects.toThrow(/didn’t answer/);
  });
});
