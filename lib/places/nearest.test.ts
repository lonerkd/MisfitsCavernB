import { describe, expect, it, vi } from 'vitest';
import { OVERPASS_ENDPOINT, USER_AGENT, NearestError, addressOf, km, nearestHelp, nearestQuery, readNearest } from './nearest';

const at = { lat: 51.0447, lng: -114.0719 };
const el = (amenity: string, name: string, dLat: number, tags: object = {}) => ({ type: 'node', lat: at.lat + dLat, lon: at.lng, tags: { amenity, name, ...tags } });

describe('nearestQuery and km', () => {
  it('asks for hospitals and police around the spot', () => {
    const q = nearestQuery(at.lat, at.lng, 1000);
    expect(q).toContain('nwr["amenity"="hospital"](around:1000,51.0447,-114.0719)');
    expect(q).toContain('nwr["amenity"="police"](around:1000,51.0447,-114.0719)');
  });
  it('measures distance on the globe', () => {
    expect(Math.round(km(51, -114, 52, -114))).toBe(111);
  });
});

describe('readNearest', () => {
  it('picks the nearest of each kind with its address and phone', () => {
    const body = { elements: [
      el('hospital', 'Far General', 0.2), el('hospital', 'Near General', 0.02, { 'addr:housenumber': '1', 'addr:street': 'Main St', 'addr:city': 'Calgary', phone: '+1 403 555 0100' }),
      el('police', 'District 1', 0.05), { type: 'way', center: { lat: at.lat + 0.01, lon: at.lng }, tags: { amenity: 'police', name: 'Downtown Station' } },
    ] };
    const r = readNearest(body, at.lat, at.lng);
    expect(r.hospital).toMatchObject({ name: 'Near General', address: '1 Main St, Calgary', phone: '+1 403 555 0100', km: 2.2 });
    expect(r.police?.name).toBe('Downtown Station');
  });
  it('prefers a hospital that says it has an emergency department, unless it is much farther, and skips one that says it has none', () => {
    const body = { elements: [el('hospital', 'Clinic', 0.01, { emergency: 'no' }), el('hospital', 'Unknown', 0.02), el('hospital', 'With ER', 0.03, { emergency: 'yes' })] };
    expect(readNearest(body, at.lat, at.lng).hospital?.name).toBe('With ER');
    const far = { elements: [el('hospital', 'Unknown', 0.01), el('hospital', 'With ER', 0.05, { emergency: 'yes' })] };
    expect(readNearest(far, at.lat, at.lng).hospital?.name).toBe('Unknown');
  });
  it('skips unnamed places and survives junk', () => {
    expect(readNearest({ elements: [el('hospital', '', 0.01)] }, at.lat, at.lng)).toEqual({ hospital: null, police: null });
    expect(readNearest(null, 0, 0)).toEqual({ hospital: null, police: null });
    expect(addressOf({})).toBeNull();
  });
});

describe('nearestHelp', () => {
  it('posts the query to Overpass with a User-Agent', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ elements: [el('police', 'District 1', 0.01)] })));
    const r = await nearestHelp(at.lat, at.lng, f as unknown as typeof fetch);
    expect(r.police?.name).toBe('District 1');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(OVERPASS_ENDPOINT);
    expect((init.headers as Record<string, string>)['User-Agent']).toBe(USER_AGENT);
    expect(String(init.body)).toContain('data=');
  });
  it('turns a refusal or no answer into a plain error', async () => {
    await expect(nearestHelp(1, 1, vi.fn(async () => new Response('', { status: 504 })) as unknown as typeof fetch)).rejects.toThrow(NearestError);
    await expect(nearestHelp(1, 1, vi.fn(async () => { throw new Error('x'); }) as unknown as typeof fetch)).rejects.toThrow(/didn’t answer/);
  });
});
