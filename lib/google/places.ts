// Places (New) Text Search, server side: a typed query in, a few places out. The key stays on the server
// (GOOGLE_MAPS_API_KEY); the browser only ever talks to app/api/google/places. Only the fields a pick needs are asked
// for (the field mask sets what Google bills), and only a handful of results.

export interface FoundPlace {
  /** Google's place id. */
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

export const PLACES_ENDPOINT = 'https://places.googleapis.com/v1/places:searchText';
const FIELDS = 'places.id,places.displayName,places.formattedAddress,places.location';
export const MAX_PLACES = 5;
export const QUERY_MAX = 200;

/** The query as sent, or null when it is too short or too long to search. */
export function placeQuery(raw: string | null | undefined): string | null {
  const q = (raw ?? '').replace(/\s+/g, ' ').trim();
  return q.length >= 2 && q.length <= QUERY_MAX ? q : null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Google's answer, reduced to well-formed places; anything malformed is dropped rather than trusted. */
export function readPlaces(body: unknown): FoundPlace[] {
  const list = (body as { places?: unknown } | null)?.places;
  if (!Array.isArray(list)) return [];
  const out: FoundPlace[] = [];
  for (const p of list) {
    const r = p as { id?: unknown; displayName?: { text?: unknown }; formattedAddress?: unknown; location?: { latitude?: unknown; longitude?: unknown } };
    const id = str(r?.id);
    const lat = num(r?.location?.latitude);
    const lng = num(r?.location?.longitude);
    if (!id || lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    const address = str(r.formattedAddress);
    out.push({ id, name: str(r.displayName?.text) || address, address, latitude: lat, longitude: lng });
    if (out.length === MAX_PLACES) break;
  }
  return out;
}

export class PlacesError extends Error {}

/** One Text Search. Throws PlacesError when Google refuses or does not answer; never includes the key in a message. */
export async function searchPlaces(key: string, query: string, fetchImpl: typeof fetch = fetch): Promise<FoundPlace[]> {
  let res: Response;
  try {
    res = await fetchImpl(PLACES_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS },
      body: JSON.stringify({ textQuery: query, pageSize: MAX_PLACES }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
  } catch {
    throw new PlacesError('Google Places didn’t answer. Try again.');
  }
  if (!res.ok) throw new PlacesError(res.status === 429 ? 'Too many place searches just now. Try again in a minute.' : 'Google Places refused the search.');
  return readPlaces(await res.json().catch(() => null));
}
