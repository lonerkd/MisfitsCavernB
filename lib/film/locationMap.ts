// A plain map of a production's places (BACKLOG 4.11): every place that has coordinates, laid out to scale on one flat canvas, with
// how far each is from the one you measure from. No map service: the places' own coordinates are the whole of it, so it works
// offline, costs nothing and never sends a location anywhere. Straight-line distance only (the road is always longer).
import { distanceKm, type Coordinates } from './coordinates';

export interface MapPlace { name: string; latitude: number; longitude: number }
export interface Pin { name: string; x: number; y: number; km: number }
export interface PlaceMapLayout {
  /** 0 to 100, left to right and top to bottom, inside an aspect of `aspect` (width over height). */
  pins: Pin[];
  aspect: number;
  /** A round distance and how wide it draws, in the same 0 to 100 units, for a scale bar. */
  scale: { km: number; width: number } | null;
  /** The furthest any place is from the one measured from. */
  farthestKm: number;
}

const ASPECT = 2;
const PAD = 12; // percent of the canvas kept clear around the outermost pins

/** The nearest "round" length at or under `km` (1, 2, 5 times a power of ten). */
export function roundKm(km: number): number {
  if (!(km > 0)) return 0;
  const p = 10 ** Math.floor(Math.log10(km));
  const m = km / p;
  return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p;
}

export function placeMap(places: readonly MapPlace[], from?: string | null): PlaceMapLayout {
  const uniq = places.filter((p, i) => places.findIndex((q) => q.name === p.name) === i);
  if (uniq.length === 0) return { pins: [], aspect: ASPECT, scale: null, farthestKm: 0 };
  const base = uniq.find((p) => p.name === from) ?? uniq[0];
  const lats = uniq.map((p) => p.latitude);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const k = Math.cos((midLat * Math.PI) / 180) || 1e-6; // a degree of longitude is shorter away from the equator
  const xs = uniq.map((p) => p.longitude * k), ys = uniq.map((p) => -p.latitude);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  // One scale both ways, so the distances on the canvas are true to each other; a lone place (or a line of them) is centred.
  const availW = 100 - 2 * PAD, availH = 100 / ASPECT - 2 * (PAD / ASPECT);
  const unit = w === 0 && h === 0 ? 0 : Math.min(w > 0 ? availW / w : Infinity, h > 0 ? availH / h : Infinity);
  const offX = (100 - w * unit) / 2, offY = (100 / ASPECT - h * unit) / 2;
  const pins = uniq.map((p, i) => ({
    name: p.name,
    x: offX + (xs[i] - x0) * unit,
    y: (offY + (ys[i] - y0) * unit) * ASPECT, // to percent of the canvas height
    km: distanceKm(base as Coordinates, p as Coordinates),
  }));
  const farthestKm = Math.max(...pins.map((p) => p.km));
  // Degrees-per-unit back to km: 1 degree of latitude is about 111.195 km.
  const kmPerUnit = unit > 0 ? 111.195 / unit : 0;
  const scaleKm = kmPerUnit > 0 ? roundKm(kmPerUnit * 25) : 0;
  return { pins, aspect: ASPECT, scale: scaleKm > 0 ? { km: scaleKm, width: scaleKm / kmPerUnit } : null, farthestKm };
}

export const kmLabel = (km: number): string => (km < 0.1 ? 'here' : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`);
