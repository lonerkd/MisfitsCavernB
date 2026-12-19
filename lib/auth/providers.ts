// Which sign-in providers this deployment actually has. Supabase Auth says so
// itself (GET <project>/auth/v1/settings → `external`), so the sign-in page and
// Settings › Sign-in methods offer a provider exactly when it is switched on in
// that project's dashboard: never a button that leads to "provider is not
// enabled", and no code change or flag when the owner adds one.

import type { OAuthProvider } from './oauth';
import { OAUTH_PROVIDERS } from './oauth';

/** The order the buttons appear in. */
export const PROVIDER_ORDER: readonly OAuthProvider[] = ['google', 'github', 'discord', 'spotify'];

/**
 * The providers to offer when the project's own answer can't be read
 * (offline, a blocked request): the two production has had on since launch,
 * so a hiccup never hides a sign-in that works.
 */
// Google alone: it is on wherever the Cavern runs, and a button for a provider a deployment lacks would only fail.
export const FALLBACK_PROVIDERS: readonly OAuthProvider[] = ['google'];

const CACHE_KEY = 'mc-auth-providers';
const CACHE_MS = 10 * 60_000;

/** The providers an Auth settings answer says are on, in button order. */
export function readEnabledProviders(settings: unknown): OAuthProvider[] | null {
  if (!settings || typeof settings !== 'object') return null;
  const external = (settings as { external?: unknown }).external;
  if (!external || typeof external !== 'object') return null;
  const on = external as Record<string, unknown>;
  return PROVIDER_ORDER.filter((p) => on[p] === true && p in OAUTH_PROVIDERS);
}

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * The providers this project has on. Cached for ten minutes in the tab so the
 * sign-in page doesn't ask on every visit; falls back to FALLBACK_PROVIDERS
 * when the answer can't be had.
 */
export async function enabledProviders(opts: {
  url?: string;
  key?: string;
  fetcher?: Fetcher;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  now?: number;
} = {}): Promise<OAuthProvider[]> {
  const url = opts.url ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = opts.key ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const now = opts.now ?? Date.now();
  const storage = opts.storage !== undefined ? opts.storage : (typeof window !== 'undefined' ? window.sessionStorage : null);
  if (!url || !key) return [...FALLBACK_PROVIDERS];

  try {
    const cached = storage?.getItem(CACHE_KEY);
    if (cached) {
      const { at, list } = JSON.parse(cached) as { at: number; list: OAuthProvider[] };
      if (now - at < CACHE_MS && Array.isArray(list)) return list.filter((p) => PROVIDER_ORDER.includes(p));
    }
  } catch { /* a bad cache entry is ignored */ }

  try {
    const res = await (opts.fetcher ?? fetch)(`${url.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [...FALLBACK_PROVIDERS];
    const list = readEnabledProviders(await res.json());
    if (!list) return [...FALLBACK_PROVIDERS];
    try { storage?.setItem(CACHE_KEY, JSON.stringify({ at: now, list })); } catch { /* storage full or off */ }
    return list;
  } catch {
    return [...FALLBACK_PROVIDERS];
  }
}
