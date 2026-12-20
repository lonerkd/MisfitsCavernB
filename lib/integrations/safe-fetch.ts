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
// - The connection itself resolves through the same check (a guarded
//   `lookup` on the socket), so a host that answers with a public address
//   when checked and an internal one when connected to is refused too.

import { lookup } from 'node:dns/promises';
import { lookup as lookupCallback, type LookupAddress } from 'node:dns';
import { request } from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import { Readable } from 'node:stream';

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
    const g = ipv6Groups(ip);
    if (!g) return true;
    const zeros = (n: number) => g.slice(0, n).every((x) => x === 0);
    const v4 = () => `${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
    // ::, ::1, and IPv4 carried inside IPv6 (::a.b.c.d, ::ffff:a.b.c.d, ::ffff:0:a.b.c.d), however it is written:
    // the URL parser turns [::ffff:127.0.0.1] into [::ffff:7f00:1], so the groups are read, not the text.
    if (zeros(6)) return true;
    if (zeros(5) && g[5] === 0xffff) return isInternalAddress(v4());
    if (zeros(4) && g[4] === 0xffff && g[5] === 0) return isInternalAddress(v4());
    return (g[0] & 0xfe00) === 0xfc00 // unique local fc00::/7
      || (g[0] & 0xffc0) === 0xfe80 // link-local fe80::/10
      || (g[0] & 0xff00) === 0xff00 // multicast
      || (g[0] === 0x64 && g[1] === 0xff9b) // NAT64, which reaches IPv4
      || (g[0] === 0x2001 && g[1] === 0x0db8) // documentation
      || g[0] === 0x2002; // 6to4, which carries an IPv4 address of its own
  }
  return true;
}

/** An IPv6 address as its eight 16-bit groups, or null when it can't be read. */
function ipv6Groups(ip: string): number[] | null {
  let s = ip.toLowerCase().replace(/%.*$/, '');
  const dotted = s.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (dotted) {
    const [a, b, c, d] = dotted.slice(1).map(Number);
    s = `${s.slice(0, dotted.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const part = (x: string) => (x ? x.split(':') : []);
  const head = part(halves[0]);
  const tail = halves.length === 2 ? part(halves[1]) : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0) return null;
  const all = [...head, ...Array(fill).fill('0'), ...tail];
  if (all.length !== 8 || all.some((x) => !/^[0-9a-f]{1,4}$/.test(x))) return null;
  return all.map((x) => parseInt(x, 16));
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

/**
 * The socket's own name lookup, refusing an internal answer: what the
 * connection actually reaches is checked, not only what was asked first.
 */
export const guardedLookup: LookupFunction = (hostname, options, callback) => {
  lookupCallback(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) { callback(err, '', 0); return; }
    const list = (addresses as unknown as LookupAddress[]) ?? [];
    if (!list.length || list.some((a) => isInternalAddress(a.address))) {
      callback(Object.assign(new Error(`Refused an internal address for ${hostname}`), { code: 'EREFUSED' }), '', 0);
      return;
    }
    if ((options as { all?: boolean }).all) (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
    else callback(null, list[0].address, list[0].family);
  });
};

/** A GET over https whose connection goes through `guardedLookup`, answered as a web Response. No redirects are followed here. */
export function guardedFetch(url: string, init: { headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<Response> {
  return new Promise((resolve, reject) => {
    let target: URL;
    try { target = new URL(url); } catch { reject(new Error('Not an address')); return; }
    if (target.protocol !== 'https:') { reject(new Error('Only https addresses are fetched')); return; }
    const req = request(target, { method: 'GET', headers: init.headers, lookup: guardedLookup, signal: init.signal }, (res) => {
      // Whatever the far end answers must become a rejection, never a throw here: this callback runs outside the
      // promise, so a throw would crash the server.
      try {
        const status = res.statusCode ?? 0;
        if (status < 200 || status > 599) { res.destroy(); reject(new Error(`Unexpected status ${status}`)); return; }
        const headers = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (v == null) continue;
          try { headers.set(k, Array.isArray(v) ? v.join(', ') : String(v)); } catch { /* a header a browser would refuse: left out */ }
        }
        // Statuses that carry no body (204, 205, 304) and redirects get none; the rest is streamed.
        const bodiless = status === 204 || status === 205 || (status >= 300 && status < 400);
        const body = bodiless ? null : (Readable.toWeb(res) as unknown as ReadableStream<Uint8Array>);
        if (!body) res.resume();
        resolve(new Response(body, { status, headers }));
      } catch (e) {
        res.destroy();
        reject(e instanceof Error ? e : new Error('Could not read the answer'));
      }
    });
    req.on('error', reject);
    req.end();
  });
}

export interface FetchedPage { url: string; html: string }

/** The page's HTML (its start), from the final address after redirects; null when it can't be had safely. */
type Fetcher = (url: string, init: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<Response>;

export async function fetchPublicPage(raw: string, opts: { userAgent: string; timeoutMs?: number; fetcher?: Fetcher; resolve?: typeof lookup } = { userAgent: 'MisfitsCavern/1.0' }): Promise<FetchedPage | null> {
  const doFetch: Fetcher = opts.fetcher ?? guardedFetch;
  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await checkedUrl(current, opts.resolve);
    if (!url) return null;
    let res: Response;
    try {
      res = await doFetch(url.toString(), {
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
