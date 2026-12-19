// Fetching a page someone pasted, without letting the address reach anything
// it shouldn't. Server only (app/api/links).
//
// - https on the default port only; no credentials in the address.
// - Every host is resolved first, and an address that is (or resolves to) a
//   private, loopback, link-local or otherwise internal one is refused, so a
//   pasted link can never make the server read its own network.
// - Redirects are followed by hand, at most three, each checked the same way.
// - Only an HTML answer is read, and only its first 512 KB.
//
// What is left is the time between the check and the connection (a host that
// changes its answer in between); the server runs on Vercel's functions,
// which have no internal services to reach.

import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;

/** Whether an IP address is one a pasted link must never reach. */
export function isInternalAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  if (v === 6) {
    const s = ip.toLowerCase();
    if (s === '::' || s === '::1') return true;
    const mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isInternalAddress(mapped[1]);
    return /^(fc|fd|fe[89ab]|ff)/.test(s) || s.startsWith('64:ff9b') || s.startsWith('2001:db8');
  }
  return true;
}

/** The address made safe to ask for, or null: https, the default port, a public host. */
export async function checkedUrl(raw: string, resolve: typeof lookup = lookup): Promise<URL | null> {
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:' || (u.port && u.port !== '443') || u.username || u.password) return null;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!host.includes('.') && !isIP(host)) return null;
  if (/(^|\.)(localhost|local|internal|localdomain)$/i.test(host)) return null;
  if (isIP(host)) return isInternalAddress(host) ? null : u;
  try {
    const answers = await resolve(host, { all: true, verbatim: true });
    if (!answers.length || answers.some((a) => isInternalAddress(a.address))) return null;
  } catch { return null; }
  return u;
}

export interface FetchedPage { url: string; html: string }

/** The page's HTML (its start), from the final address after redirects; null when it can't be had safely. */
export async function fetchPublicPage(raw: string, opts: { userAgent: string; timeoutMs?: number; fetcher?: typeof fetch; resolve?: typeof lookup } = { userAgent: 'MisfitsCavern/1.0' }): Promise<FetchedPage | null> {
  const doFetch = opts.fetcher ?? fetch;
  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await checkedUrl(current, opts.resolve);
    if (!url) return null;
    let res: Response;
    try {
      res = await doFetch(url.toString(), {
        redirect: 'manual',
        headers: { 'User-Agent': opts.userAgent, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1', 'Accept-Language': 'en' },
        signal: AbortSignal.timeout(opts.timeoutMs ?? 6000),
      });
    } catch { return null; }
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get('location');
      if (!next) return null;
      try { current = new URL(next, url).toString(); } catch { return null; }
      continue;
    }
    if (!res.ok) return null;
    const type = res.headers.get('content-type') ?? '';
    if (!/text\/html|application\/xhtml\+xml/i.test(type)) return null;
    const html = await readCapped(res, MAX_BYTES);
    return html == null ? null : { url: url.toString(), html };
  }
  return null;
}

async function readCapped(res: Response, max: number): Promise<string | null> {
  if (!res.body) {
    try { return (await res.text()).slice(0, max); } catch { return null; }
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (size < max) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.byteLength;
    }
  } catch { return null; } finally {
    try { await reader.cancel(); } catch { /* already closed */ }
  }
  const all = new Uint8Array(Math.min(size, max));
  let at = 0;
  for (const c of chunks) { const part = c.subarray(0, Math.max(0, all.length - at)); all.set(part, at); at += part.length; if (at >= all.length) break; }
  return new TextDecoder('utf-8', { fatal: false }).decode(all);
}
