// Place search on OpenStreetMap data, server side only. The provider is Geoapify (owner's pick, 2026-12-19: a hosted
// OpenStreetMap geocoder whose free plan needs no card, 3,000 searches a day, commercial use allowed). Its key
// (GEOAPIFY_API_KEY) stays on the server. Another provider, Google included, slots in as another PlaceProvider.
// Credit shown beside results: "Powered by Geoapify" and © OpenStreetMap contributors.

export interface FoundPlace {
  /** The provider's id for the place. */
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface PlaceProvider {
  name: string;
  search(query: string, fetchImpl?: typeof fetch): Promise<FoundPlace[]>;
}

export const MAX_PLACES = 5;
export const QUERY_MAX = 200;
export const GEOAPIFY_ENDPOINT = 'https://api.geoapify.com/v1/geocode/search';

/** The query as sent, or null when it is too short or too long to search. */
export function placeQuery(raw: string | null | undefined): string | null {
  const q = (raw ?? '').replace(/\s+/g, ' ').trim();
  return q.length >= 2 && q.length <= QUERY_MAX ? q : null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Geoapify's answer (format=json), reduced to well-formed places; anything malformed is dropped rather than trusted. */
export function readGeoapify(body: unknown): FoundPlace[] {
  const list = (body as { results?: unknown } | null)?.results;
  if (!Array.isArray(list)) return [];
  const out: FoundPlace[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const r = (item ?? {}) as Record<string, unknown>;
    const id = str(r.place_id);
    const lat = num(r.lat);
    const lng = num(r.lon);
    if (!id || seen.has(id) || lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    seen.add(id);
    const address = str(r.formatted) || [str(r.address_line1), str(r.address_line2)].filter(Boolean).join(', ');
    out.push({ id, name: str(r.name) || str(r.address_line1) || address, address, latitude: lat, longitude: lng });
    if (out.length === MAX_PLACES) break;
  }
  return out;
}

export class PlacesError extends Error {}

/** Geoapify's search. Errors never carry the request address, which holds the key. */
export function geoapify(key: string): PlaceProvider {
  return {
    name: 'geoapify',
    async search(query, fetchImpl = fetch) {
      const url = `${GEOAPIFY_ENDPOINT}?${new URLSearchParams({ text: query, limit: String(MAX_PLACES), format: 'json', apiKey: key })}`;
      let res: Response;
      try {
        res = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
      } catch {
        throw new PlacesError('Place search didn’t answer. Try again, or paste coordinates.');
      }
      if (!res.ok) throw new PlacesError(res.status === 429 ? 'Place search has reached today’s limit. Paste coordinates for now.' : 'Place search is unavailable right now. Paste coordinates instead.');
      return readGeoapify(await res.json().catch(() => null));
    },
  };
}

/** The provider this deployment has set up, or null. */
export function placeProvider(env: Record<string, string | undefined> = process.env): PlaceProvider | null {
  const key = env.GEOAPIFY_API_KEY?.trim();
  return key ? geoapify(key) : null;
}

/** A small per-server cache, so the same search costs one request a day at most. */
export function placeCache(max = 300, ttlMs = 24 * 60 * 60 * 1000) {
  const m = new Map<string, { at: number; places: FoundPlace[] }>();
  return {
    get(q: string, now = Date.now()): FoundPlace[] | null {
      const k = q.toLowerCase();
      const hit = m.get(k);
      if (!hit) return null;
      if (now - hit.at > ttlMs) { m.delete(k); return null; }
      return hit.places;
    },
    set(q: string, places: FoundPlace[], now = Date.now()) {
      const k = q.toLowerCase();
      m.delete(k);
      m.set(k, { at: now, places });
      if (m.size > max) m.delete(m.keys().next().value as string);
    },
  };
}
