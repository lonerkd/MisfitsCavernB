// What a web page says about itself, read from its <head>: the title, the
// description and the picture it offers for previews (Open Graph and Twitter
// cards, which articles, Pinterest pins, blogs and shops all carry). Pure:
// app/api/links fetches the page (lib/integrations/safe-fetch) and hands the
// HTML here. Also the special readers for Wikipedia (its summary API) and
// Pinterest pins, which come into the library as the pin's picture.

import type { Pin } from './links';

export interface PageDetails {
  title: string;
  description: string | null;
  image: string | null;
  site: string | null;
}

const decode = (s: string) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => { const n = parseInt(h, 16); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; })
  .replace(/&#(\d+);/g, (_, d) => { const n = Number(d); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; })
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&');

const clean = (v: string | null | undefined, n: number): string | null => {
  if (!v) return null;
  const s = decode(v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? (s.length > n ? `${s.slice(0, n - 1)}…` : s) : null;
};

/** An absolute https address for a picture, resolved against the page; null for anything else. */
export function absoluteHttps(raw: string | null | undefined, base: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(decode(raw.trim()), base);
    return u.protocol === 'https:' && u.toString().length <= 2000 ? u.toString() : null;
  } catch { return null; }
}

/** Every <meta> tag's name/property and content, lower-cased names. */
function metaTags(head: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const key = tag.match(/\b(?:property|name|itemprop)\s*=\s*(["'])(.*?)\1/i)?.[2]?.toLowerCase();
    const content = tag.match(/\bcontent\s*=\s*(["'])([\s\S]*?)\1/i)?.[2];
    if (key && content != null && !out.has(key)) out.set(key, content);
  }
  return out;
}

/** The page's own account of itself; null when it offers no title at all. */
export function readPageMeta(html: string, pageUrl: string): PageDetails | null {
  const head = html.slice(0, 400_000).split(/<\/head>/i)[0];
  const meta = metaTags(head);
  const title = clean(meta.get('og:title') ?? meta.get('twitter:title') ?? head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1], 200);
  if (!title) return null;
  let host: string | null = null;
  try { host = new URL(pageUrl).hostname.replace(/^www\./, ''); } catch { /* no host */ }
  return {
    title,
    description: clean(meta.get('og:description') ?? meta.get('twitter:description') ?? meta.get('description'), 400),
    image: absoluteHttps(meta.get('og:image:secure_url') ?? meta.get('og:image') ?? meta.get('twitter:image') ?? meta.get('twitter:image:src'), pageUrl),
    site: clean(meta.get('og:site_name'), 80) ?? host,
  };
}

/**
 * Wikipedia language editions that get the summary API. The host is always picked
 * from this fixed list, never built from the link's own text, so a link can only
 * ever send the request to one of these hosts. Any other edition is read as an
 * ordinary page.
 */
const WIKIPEDIA_EDITIONS = [
  'en', 'simple', 'ar', 'az', 'be', 'bg', 'bn', 'ca', 'cs', 'cy', 'da', 'de', 'el', 'eo', 'es', 'et', 'eu', 'fa', 'fi', 'fr', 'ga', 'gl',
  'he', 'hi', 'hr', 'hu', 'hy', 'id', 'is', 'it', 'ja', 'ka', 'kk', 'ko', 'la', 'lt', 'lv', 'mk', 'ml', 'mr', 'ms', 'nl', 'nn', 'no',
  'pl', 'pt', 'ro', 'ru', 'sh', 'sk', 'sl', 'sq', 'sr', 'sv', 'sw', 'ta', 'te', 'th', 'tl', 'tr', 'uk', 'ur', 'uz', 'vi', 'zh', 'yue',
] as const;

/** The summary-API address for a Wikipedia article link; null for anything else. */
export function wikipediaSummaryUrl(raw: string): string | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  const m = u.hostname.match(/^(?:([a-z]{2,3}(?:-[a-z]+)?)\.)?(?:m\.)?wikipedia\.org$/);
  if (!m || u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const title = u.pathname.match(/^\/wiki\/(.+)$/)?.[1];
  if (!title) return null;
  const lang = WIKIPEDIA_EDITIONS.find((e) => e === (m[1] ?? 'en'));
  if (!lang) return null;
  // A title with a bare % (100%_Pure) is not percent-encoding: it is read as written.
  let name = title;
  try { name = decodeURIComponent(title); } catch { /* kept as written */ }
  return `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`;
}

/** A Wikipedia summary answer as page details. */
export function readWikipediaSummary(json: unknown): PageDetails | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as { title?: unknown; extract?: unknown; thumbnail?: { source?: unknown }; type?: unknown };
  if (o.type === 'disambiguation' && typeof o.title === 'string') {
    return { title: o.title.slice(0, 200), description: 'A Wikipedia page that lists several meanings of this name.', image: null, site: 'Wikipedia' };
  }
  const title = typeof o.title === 'string' ? clean(o.title, 200) : null;
  if (!title) return null;
  const image = typeof o.thumbnail?.source === 'string' ? absoluteHttps(o.thumbnail.source, 'https://upload.wikimedia.org/') : null;
  return { title, description: typeof o.extract === 'string' ? clean(o.extract, 400) : null, image, site: 'Wikipedia' };
}

/** Whether an address is a single Pinterest pin (or its pin.it short link). */
export function isPinterestPin(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    if (u.hostname === 'pin.it') return /^\/[A-Za-z0-9]+\/?$/.test(u.pathname);
    return /^([a-z]{2,3}\.)?pinterest\.[a-z.]{2,6}$/.test(u.hostname.replace(/^www\./, '')) && /^\/pin\/[^/]+\/?$/.test(u.pathname);
  } catch { return false; }
}

/** A pin page's details as a pin: its picture at Pinterest's own size, and the pin's page. */
export function pinFromPage(details: PageDetails, pinUrl: string): Pin | null {
  if (!details.image) return null;
  let host: string;
  try { host = new URL(details.image).hostname; } catch { return null; }
  if (host !== 'i.pinimg.com') return null;
  const title = details.description && /^(pin on|pinterest)/i.test(details.title) ? details.description : details.title;
  return { title: title.slice(0, 200), pinUrl, imageUrl: details.image.replace(/^(https:\/\/i\.pinimg\.com)\/(\d+x|originals)\//, '$1/564x/') };
}
