// The nearest hospital (with an emergency department, where the map says) and police station to a shoot's location,
// from OpenStreetMap through the public Overpass API: free and keyless. Server side only. It only suggests: the call
// sheet fills its Emergency fields when a person picks a suggestion, never on its own.

export interface NearPlace {
  kind: 'hospital' | 'police';
  name: string;
  address: string | null;
  phone: string | null;
  /** Straight-line distance, in kilometres, one decimal. */
  km: number;
  /** Whether the map says it has an emergency department (hospitals only; null when it doesn't say). */
  emergency: boolean | null;
}

export const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';
export const USER_AGENT = 'TheCavern/1.0 (call sheet safety)';
export const RADIUS_M = 25_000;

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** The Overpass query: hospitals and police within the radius, as points (centres for buildings). */
export function nearestQuery(lat: number, lng: number, radius = RADIUS_M): string {
  const around = `(around:${radius},${lat},${lng})`;
  return `[out:json][timeout:20];(nwr["amenity"="hospital"]${around};nwr["amenity"="police"]${around};);out center tags 60;`;
}

/** Great-circle distance in kilometres. */
export function km(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(bLat - aLat);
  const dLng = r(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** One line of address from OpenStreetMap's addr:* tags, or null. */
export function addressOf(tags: Record<string, unknown>): string | null {
  const street = [str(tags['addr:housenumber']), str(tags['addr:street'])].filter(Boolean).join(' ');
  const line = [street, str(tags['addr:city'])].filter(Boolean).join(', ');
  return line || null;
}

/**
 * The nearest of each kind, from Overpass's answer. A hospital that says it has an emergency department wins over a
 * closer one that says it has none; unnamed places are skipped, because a call sheet needs a name to call.
 */
export function readNearest(body: unknown, lat: number, lng: number): { hospital: NearPlace | null; police: NearPlace | null } {
  const els = (body as { elements?: unknown } | null)?.elements;
  const list = Array.isArray(els) ? els : [];
  const places: NearPlace[] = [];
  for (const e of list) {
    const r = (e ?? {}) as { lat?: unknown; lon?: unknown; center?: { lat?: unknown; lon?: unknown }; tags?: Record<string, unknown> };
    const tags = r.tags ?? {};
    const kind = tags.amenity === 'hospital' ? 'hospital' : tags.amenity === 'police' ? 'police' : null;
    const pLat = typeof r.lat === 'number' ? r.lat : typeof r.center?.lat === 'number' ? r.center.lat : null;
    const pLng = typeof r.lon === 'number' ? r.lon : typeof r.center?.lon === 'number' ? r.center.lon : null;
    const name = str(tags.name).slice(0, 120);
    if (!kind || pLat === null || pLng === null || !name) continue;
    const em = str(tags.emergency);
    places.push({
      kind, name, address: addressOf(tags),
      phone: (str(tags.phone) || str(tags['contact:phone'])).slice(0, 40) || null,
      km: Math.round(km(lat, lng, pLat, pLng) * 10) / 10,
      emergency: kind === 'hospital' ? (em === 'yes' ? true : em === 'no' ? false : null) : null,
    });
  }
  const best = (kind: NearPlace['kind']) => {
    const of = places.filter((p) => p.kind === kind && p.emergency !== false).sort((a, b) => a.km - b.km);
    const withEr = of.filter((p) => p.emergency === true);
    // An emergency department within twice the distance of the nearest beats an unknown one.
    if (withEr[0] && of[0] && withEr[0].km <= of[0].km * 2) return withEr[0];
    return of[0] ?? null;
  };
  return { hospital: best('hospital'), police: best('police') };
}

export class NearestError extends Error {}

export async function nearestHelp(lat: number, lng: number, fetchImpl: typeof fetch = fetch): Promise<{ hospital: NearPlace | null; police: NearPlace | null }> {
  let res: Response;
  try {
    res = await fetchImpl(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ data: nearestQuery(lat, lng) }).toString(),
      signal: AbortSignal.timeout(25_000),
      cache: 'no-store',
    });
  } catch {
    throw new NearestError('The map service didn’t answer. Try again, or type the details in.');
  }
  if (!res.ok) throw new NearestError(res.status === 429 ? 'The map service is busy. Try again in a minute.' : 'The map service is unavailable right now. Type the details in.');
  return readNearest(await res.json().catch(() => null), lat, lng);
}
