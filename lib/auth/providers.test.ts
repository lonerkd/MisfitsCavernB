import { describe, expect, it, vi } from 'vitest';
import { enabledProviders, FALLBACK_PROVIDERS, readEnabledProviders } from './providers';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const answer = (body: unknown, ok = true) => vi.fn(async () => ({ ok, json: async () => body }) as Response);

describe('readEnabledProviders', () => {
  it('keeps the providers switched on, in button order, and only the ones the suite knows', () => {
    expect(readEnabledProviders({ external: { spotify: true, discord: true, google: true, apple: true, github: false, email: true } }))
      .toEqual(['google', 'discord', 'spotify']);
  });
  it('is null for an answer without the providers', () => {
    expect(readEnabledProviders(null)).toBeNull();
    expect(readEnabledProviders({})).toBeNull();
  });
  it('is empty when none are on', () => {
    expect(readEnabledProviders({ external: { email: true } })).toEqual([]);
  });
});

describe('enabledProviders', () => {
  const base = { url: 'https://p.supabase.co/', key: 'k', now: 1_000_000 };

  it('asks the project and sends its key', async () => {
    const fetcher = answer({ external: { github: true } });
    expect(await enabledProviders({ ...base, fetcher, storage: memory() })).toEqual(['github']);
    expect(fetcher).toHaveBeenCalledWith('https://p.supabase.co/auth/v1/settings', expect.objectContaining({ headers: { apikey: 'k' } }));
  });

  it('answers from the tab for ten minutes, then asks again', async () => {
    const storage = memory();
    await enabledProviders({ ...base, fetcher: answer({ external: { google: true } }), storage });
    const second = answer({ external: { discord: true } });
    expect(await enabledProviders({ ...base, now: base.now + 60_000, fetcher: second, storage })).toEqual(['google']);
    expect(second).not.toHaveBeenCalled();
    expect(await enabledProviders({ ...base, now: base.now + 11 * 60_000, fetcher: second, storage })).toEqual(['discord']);
  });

  it('falls back to the long-standing providers when the answer cannot be had', async () => {
    expect(await enabledProviders({ ...base, fetcher: answer({}, false), storage: null })).toEqual([...FALLBACK_PROVIDERS]);
    expect(await enabledProviders({ ...base, fetcher: vi.fn(async () => { throw new Error('offline'); }), storage: null })).toEqual([...FALLBACK_PROVIDERS]);
    expect(await enabledProviders({ ...base, fetcher: answer({ nothing: 1 }), storage: null })).toEqual([...FALLBACK_PROVIDERS]);
  });

  it('does not cache a fallback', async () => {
    const storage = memory();
    await enabledProviders({ ...base, fetcher: answer({}, false), storage });
    expect(await enabledProviders({ ...base, fetcher: answer({ external: { spotify: true } }), storage })).toEqual(['spotify']);
  });
});
