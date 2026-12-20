// What open data knows about a place, for a location in Locations: photos taken near it (Wikimedia Commons, each with
// its author and licence), its opening hours, website and phone from OpenStreetMap (through Geoapify's place details,
// when the site has GEOAPIFY_API_KEY), and a short description and image from Wikidata when OpenStreetMap links one.
// All free; server side only; nothing from Google. Owner, 2026-12-19: "Frankenstein our own" Google-style details.

export interface PlacePhoto {
  /** A thumbnail about 480 px wide. */
  thumb: string;
  /** The file's page on Wikimedia Commons, where its full credit and licence are. */
  page: string;
  credit: string;
  license: string;
}

export interface PlaceAbout {
  photos: PlacePhoto[];
  description: string | null;
  hours: string | null;
  website: string | null;
  phone: string | null;
}

export const USER_AGENT = 'TheCavern/1.0 (location details)';
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const GEOAPIFY_DETAILS = 'https://api.geoapify.com/v2/place-details';
const WIKIDATA = 'https://www.wikidata.org/wiki/Special:EntityData/';
export const MAX_PHOTOS = 8;

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
// &amp; is decoded last, so an escaped entity such as &amp;quot; stays literal text.
const plain = (html: unknown): string => str(html).replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const https = (u: unknown): string | null => { const s = str(u); try { const url = new URL(s); return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null; } catch { return null; } };

export function isCoordinatePair(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/** Commons' imageinfo pages, reduced to photos with a thumbnail, a page, an author and a licence. Order kept. */
export function readCommons(body: unknown): PlacePhoto[] {
  const pages = (body as { query?: { pages?: unknown } } | null)?.query?.pages;
  const list = Array.isArray(pages) ? pages : pages && typeof pages === 'object' ? Object.values(pages as object) : [];
  const ordered = [...list].sort((a, b) => (Number((a as { index?: number }).index ?? 0) - Number((b as { index?: number }).index ?? 0)));
  const out: PlacePhoto[] = [];
  for (const p of ordered) {
    const info = (p as { imageinfo?: unknown[] }).imageinfo?.[0] as { thumburl?: unknown; descriptionurl?: unknown; mime?: unknown; extmetadata?: Record<string, { value?: unknown }> } | undefined;
    if (!info) continue;
    const thumb = https(info.thumburl);
    const page = https(info.descriptionurl);
    if (!thumb || !page || !/^image\/(jpeg|png|webp)$/.test(str(info.mime) || 'image/jpeg')) continue;
    const meta = info.extmetadata ?? {};
    const credit = plain(meta.Artist?.value).slice(0, 120) || 'Unknown author';
    const license = plain(meta.LicenseShortName?.value).slice(0, 60) || 'see the file page';
    out.push({ thumb, page, credit, license });
    if (out.length === MAX_PHOTOS) break;
  }
  return out;
}

/** OpenStreetMap's tags for the place, as Geoapify's place details return them. */
export function readDetails(body: unknown): { hours: string | null; website: string | null; phone: string | null; wikidata: string | null } {
  const props = ((body as { features?: Array<{ properties?: Record<string, unknown> }> } | null)?.features?.[0]?.properties) ?? {};
  const raw = ((props.datasource as { raw?: Record<string, unknown> } | undefined)?.raw) ?? {};
  const contact = (props.contact as Record<string, unknown> | undefined) ?? {};
  const hours = (str(raw.opening_hours) || str(props.opening_hours)).slice(0, 200) || null;
  const website = https(raw.website) ?? https(raw['contact:website']) ?? https(props.website);
  const phone = (str(raw.phone) || str(raw['contact:phone']) || str(contact.phone)).slice(0, 40) || null;
  const wd = str(raw.wikidata) || str((props.wiki_and_media as Record<string, unknown> | undefined)?.wikidata);
  return { hours, website, phone, wikidata: /^Q\d{1,12}$/.test(wd) ? wd : null };
}

/** Wikidata's English description and its image file (P18), if any. */
export function readWikidata(body: unknown, id: string): { description: string | null; image: string | null } {
  const e = (body as { entities?: Record<string, { descriptions?: Record<string, { value?: unknown }>; claims?: Record<string, Array<{ mainsnak?: { datavalue?: { value?: unknown } } }>> }> } | null)?.entities?.[id];
  if (!e) return { description: null, image: null };
  const description = str(e.descriptions?.en?.value).slice(0, 300) || null;
  const image = str(e.claims?.P18?.[0]?.mainsnak?.datavalue?.value) || null;
  return { description, image };
}

async function json(url: string, fetchImpl: typeof fetch): Promise<unknown> {
  try {
    const res = await fetchImpl(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

const commonsParams = (extra: Record<string, string>) => `${COMMONS_API}?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '480', iiextmetadatafilter: 'Artist|LicenseShortName', ...extra })}`;

/**
 * Everything open data has on the place at these coordinates. Each source is optional: one that fails or is not set up
 * leaves its part empty, and the rest still comes back.
 */
export async function aboutPlace(lat: number, lng: number, opts: { geoapifyKey?: string | null; fetchImpl?: typeof fetch } = {}): Promise<PlaceAbout> {
  const f = opts.fetchImpl ?? fetch;
  const near = commonsParams({ generator: 'geosearch', ggscoord: `${lat}|${lng}`, ggsradius: '400', ggsnamespace: '6', ggslimit: String(MAX_PHOTOS) });
  const detailsUrl = opts.geoapifyKey ? `${GEOAPIFY_DETAILS}?${new URLSearchParams({ lat: String(lat), lon: String(lng), features: 'details', apiKey: opts.geoapifyKey })}` : null;
  const [nearBody, detailsBody] = await Promise.all([json(near, f), detailsUrl ? json(detailsUrl, f) : Promise.resolve(null)]);
  let photos = readCommons(nearBody);
  const details = readDetails(detailsBody);
  let description: string | null = null;
  if (details.wikidata) {
    const wd = readWikidata(await json(`${WIKIDATA}${details.wikidata}.json`, f), details.wikidata);
    description = wd.description;
    if (wd.image) {
      const lead = readCommons(await json(commonsParams({ titles: `File:${wd.image}` }), f));
      photos = [...lead, ...photos.filter((p) => !lead.some((l) => l.page === p.page))].slice(0, MAX_PHOTOS);
    }
  }
  return { photos, description, hours: details.hours, website: details.website, phone: details.phone };
}
