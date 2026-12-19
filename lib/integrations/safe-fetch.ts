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
    const req = request(url, { method: 'GET', headers: init.headers, lookup: guardedLookup, signal: init.signal }, (res) => {
      const headers = new Headers();
      for (const [k, v] of Object.entries(res.headers)) if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : String(v));
      const status = res.statusCode ?? 502;
      const body = status >= 300 && status < 400 ? null : (Readable.toWeb(res) as unknown as ReadableStream<Uint8Array>);
      if (!body) res.resume();
      resolve(new Response(body, { status, headers }));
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
