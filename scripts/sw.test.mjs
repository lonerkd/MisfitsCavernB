import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';

// public/sw.js is the offline-first service worker. These tests load it in a
// vm with mocked self/caches/fetch and drive its fetch handler the way the
// browser would, because the failure it guards against — a stale cached page
// served as if it were current — only exists in the worker's behaviour.
const SRC = readFileSync(resolve('public/sw.js'), 'utf8');

class FakeResponse {
  constructor(body, init = {}) {
    this.body = body;
    this.status = init.status ?? 200;
    this.headers = init.headers ?? {};
    this.type = 'basic';
    this.redirected = false;
  }
  get ok() { return this.status >= 200 && this.status < 300; }
  clone() { const r = new FakeResponse(this.body, { status: this.status, headers: this.headers }); r.type = this.type; r.redirected = this.redirected; return r; }
}

function loadWorker(fetchImpl, extra = {}) {
  const handlers = {};
  const stores = new Map(); // cache name -> Map(url -> response)
  const caches = {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return { put: async (req, res) => { store.set(typeof req === 'string' ? req : req.url, res); }, addAll: async () => {} };
    },
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (req) => {
      const url = typeof req === 'string' ? req : req.url;
      for (const store of stores.values()) if (store.has(url)) return store.get(url);
      return undefined;
    },
  };
  const self = {
    addEventListener: (type, fn) => { handlers[type] = fn; },
    location: { origin: 'https://cavern.test' },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    registration: {},
    ...extra,
  };
  const context = vm.createContext({
    self, caches, fetch: fetchImpl, Response: FakeResponse, URL,
    console, Promise, Set, Map,
  });
  vm.runInContext(SRC, context);
  const navigate = async (path) => {
    let result;
    const event = {
      request: { method: 'GET', mode: 'navigate', url: `https://cavern.test${path}` },
      respondWith: (p) => { result = p; },
    };
    handlers.fetch(event);
    return result;
  };
  return { navigate, stores, handlers };
}

const okPage = async () => new FakeResponse('<html>fresh</html>');

describe('service worker: navigation caching', () => {
  beforeEach(() => { expect(SRC).toContain("const CACHE = 'mc-shell-v4'"); });

  it('caches an ordinary page after a successful visit', async () => {
    const { navigate, stores } = loadWorker(okPage);
    const res = await navigate('/lounge');
    expect(res.status).toBe(200);
    const all = [...stores.values()].flatMap((s) => [...s.keys()]);
    expect(all).toContain('https://cavern.test/lounge');
  });

  it('never caches the auth page', async () => {
    const { navigate, stores } = loadWorker(okPage);
    const res = await navigate('/auth');
    expect(res.status).toBe(200);
    const all = [...stores.values()].flatMap((s) => [...s.keys()]);
    expect(all).not.toContain('https://cavern.test/auth');
  });

  it('serves the offline notice for the auth page when the network fails, even with a stale copy cached', async () => {
    const { navigate, stores } = loadWorker(async () => { throw new Error('offline'); });
    // A stale /auth copy left by an older worker version.
    stores.set('mc-shell-v3', new Map([['https://cavern.test/auth', new FakeResponse('<html>stale sign-in</html>')]]));
    const res = await navigate('/auth');
    expect(res.status).toBe(503);
    expect(res.body).toContain("You're offline");
  });

  it('still serves a cached ordinary page when the network fails', async () => {
    const { navigate, stores } = loadWorker(async () => { throw new Error('offline'); });
    stores.set('mc-shell-v4', new Map([['https://cavern.test/lounge', new FakeResponse('<html>cached lounge</html>')]]));
    const res = await navigate('/lounge');
    expect(res.status).toBe(200);
    expect(res.body).toContain('cached lounge');
  });

  it('opens a kept editor offline whatever the link\'s query, and still says offline for a page never kept', async () => {
    const { navigate, stores } = loadWorker(async () => { throw new Error('offline'); });
    stores.set('mc-shell-v4', new Map([['https://cavern.test/editor', new FakeResponse('<html>kept editor</html>')]]));
    const write = await navigate('/editor?view=write&script=abc');
    expect(write.status).toBe(200);
    expect(write.body).toContain('kept editor');
    const other = await navigate('/studio?tab=post');
    expect(other.status).toBe(503);
  });
});

describe('service worker: a push sets the installed app\'s icon badge (BACKLOG 3.13)', () => {
  const push = (payload, nav) => {
    const shown = [];
    const calls = [];
    const { handlers } = loadWorker(okPage, {
      registration: { showNotification: async (title, opts) => { shown.push({ title, opts }); } },
      navigator: nav === undefined ? {
        setAppBadge: async (n) => { calls.push(['set', n]); },
        clearAppBadge: async () => { calls.push(['clear']); },
      } : nav,
    });
    let done;
    handlers.push({ data: { json: () => payload, text: () => '' }, waitUntil: (p) => { done = p; } });
    return done.then(() => ({ shown, calls }));
  };

  it('shows the unread count the server sent', async () => {
    const { shown, calls } = await push({ title: 'Call sheet', link: '/call/a', badge: 3 });
    expect(calls).toEqual([['set', 3]]);
    expect(shown[0].title).toBe('Call sheet');
  });
  it('clears the badge at zero, and leaves it alone when the push carries no count', async () => {
    expect((await push({ title: 'x', badge: 0 })).calls).toEqual([['clear']]);
    expect((await push({ title: 'x' })).calls).toEqual([]);
  });
  it('still shows the notification where the badge is refused or missing', async () => {
    const refused = await push({ title: 'x', badge: 2 }, { setAppBadge: () => Promise.reject(new Error('no')), clearAppBadge: async () => {} });
    expect(refused.shown).toHaveLength(1);
    const missing = await push({ title: 'y', badge: 2 }, {});
    expect(missing.shown).toHaveLength(1);
  });
});
