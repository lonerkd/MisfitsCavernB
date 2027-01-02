import { describe, expect, it } from 'vitest';
import { kmLabel, placeMap, roundKm } from './locationMap';

const A = { name: 'HARBOUR', latitude: 49.29, longitude: -123.12 };
const B = { name: 'FOREST', latitude: 49.29, longitude: -123.02 };
const C = { name: 'HOSPITAL', latitude: 49.35, longitude: -123.12 };

describe('placeMap', () => {
  it('draws nothing for no places and centres a lone one', () => {
    expect(placeMap([]).pins).toEqual([]);
    const one = placeMap([A]);
    expect(one.pins[0]).toMatchObject({ x: 50, y: 50, km: 0 });
    expect(one.scale).toBeNull();
  });
  it('keeps distances true to each other on the canvas and measures from the chosen place', () => {
    const m = placeMap([A, B, C], 'HARBOUR');
    const [a, b, c] = m.pins;
    expect(a.km).toBe(0);
    expect(b.km).toBeGreaterThan(6); // ~0.1° of longitude at 49°N
    expect(b.km).toBeLessThan(8);
    expect(c.km).toBeGreaterThan(6); // ~0.06° of latitude
    expect(c.km).toBeLessThan(7.5);
    // West to east is left to right, north is up.
    expect(b.x).toBeGreaterThan(a.x);
    expect(c.y).toBeLessThan(a.y);
    // On-canvas distance matches the real ratio (canvas height is width / aspect).
    const px = (p: typeof a, q: typeof a) => Math.hypot(p.x - q.x, (p.y - q.y) / m.aspect);
    expect(px(a, b) / px(a, c)).toBeCloseTo(b.km / c.km, 1);
    expect(m.pins.every((p) => p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100)).toBe(true);
  });
  it('measures from the first place when the named one is not there, and ignores repeats', () => {
    const m = placeMap([A, A, B], 'NOWHERE');
    expect(m.pins).toHaveLength(2);
    expect(m.pins[0].km).toBe(0);
  });
  it('gives a scale bar of a round distance', () => {
    const m = placeMap([A, B, C]);
    expect(m.scale).not.toBeNull();
    expect([1, 2, 5].includes(m.scale!.km / 10 ** Math.floor(Math.log10(m.scale!.km)))).toBe(true);
    expect(m.scale!.width).toBeGreaterThan(0);
  });
});

describe('labels', () => {
  it('rounds to 1, 2 or 5 times a power of ten', () => {
    expect([roundKm(0.7), roundKm(1.9), roundKm(3), roundKm(7), roundKm(26), roundKm(0)]).toEqual([0.5, 1, 2, 5, 20, 0]);
  });
  it('says here, tenths of a kilometre, then whole ones', () => {
    expect([kmLabel(0), kmLabel(2.34), kmLabel(41.6)]).toEqual(['here', '2.3 km', '42 km']);
  });
});
