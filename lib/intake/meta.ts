// What a kept link's unfurl stores in `intake_items.meta` (BACKLOG 3.88, slice 6): its title, site, picture and kind, or the moment it
// failed. Never page HTML or a description. Each text at most 300 characters, the picture only an absolute https address, and the
// whole under the column's 4 KB check (the picture goes first, then the site). Pure.

import type { LinkResult } from '@/lib/integrations/link-details';

export type UnfurlMeta =
  | { title?: string; site?: string; image?: string; kind?: 'page' | 'video' | 'board' | 'pin'; fetched_at: string }
  | { failed_at: string };

export const META_BYTES = 4096;
const cut = (v: string | null | undefined): string | undefined => {
  const s = (v ?? '').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, 300) : undefined;
};
const https = (v: string | null | undefined): string | undefined => {
  try { const u = new URL(String(v ?? '')); return u.protocol === 'https:' && u.toString().length <= 2000 ? u.toString() : undefined; } catch { return undefined; }
};
const hostOf = (url: string): string | undefined => { try { return new URL(url).hostname.replace(/^www\./, '') || undefined; } catch { return undefined; } };
const bytes = (o: object) => new TextEncoder().encode(JSON.stringify(o)).length;

/** The meta to store for what `linkDetails` found at `url`; a link that told us nothing is a failure, kept so it is never fetched again. */
export function unfurlMeta(url: string, r: LinkResult, now: Date): UnfurlMeta {
  const at = now.toISOString();
  let m: { title?: string; site?: string; image?: string; kind?: 'page' | 'video' | 'board' | 'pin' };
  switch (r.type) {
    case 'video': m = { title: cut(r.details.title), site: cut(r.details.author) ?? hostOf(url), image: https(r.details.thumbnail), kind: 'video' }; break;
    case 'page': m = { title: cut(r.details.title), site: cut(r.details.site) ?? hostOf(url), image: https(r.details.image), kind: 'page' }; break;
    case 'pin': m = { title: cut(r.pin.title), site: 'Pinterest', image: https(r.pin.imageUrl), kind: 'pin' }; break;
    case 'board': m = r.board || r.pins.length ? { title: cut(r.board), site: 'Pinterest', image: https(r.pins[0]?.imageUrl), kind: 'board' } : {}; break;
    default: m = {};
  }
  const out = Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)) as typeof m;
  if (!out.title && !out.site) return { failed_at: at };
  const meta = { ...out, fetched_at: at };
  if (bytes(meta) > META_BYTES) delete meta.image;
  if (bytes(meta) > META_BYTES) delete meta.site;
  return meta;
}

/** Whether a row's meta already holds an unfurl (done or failed): then it is never fetched again. */
export function unfurled(meta: unknown): boolean {
  if (!meta || typeof meta !== 'object') return false;
  const m = meta as Record<string, unknown>;
  return typeof m.fetched_at === 'string' || typeof m.failed_at === 'string';
}
