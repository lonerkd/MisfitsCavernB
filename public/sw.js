// The Cavern — offline-first service worker.
// Strategy: every visited route is cached (network-first, cache fallback), and
// hashed /_next/static assets are cache-first (immutable). Cross-origin calls
// (Supabase, Spotify, Openverse) are never intercepted, so a missing network
// surfaces as an ordinary failure rather than a cached lie.
//
// v2: navigations only cache plain 200 pages (never auth redirects), and a
// failed navigation falls back to that same page's cache or an offline notice —
// never to the cached home page, which rewrote the URL to "/" and made sign-in
// look like it dropped the user on the landing page.
//
// v3: The Cavern's R13 icons (the old "M" icon was cached in v2).
//
// v4: the auth page is never cached and never served from cache. A cached
// /auth from an older build (old headings, the pre-fix sign-in flow) could be
// served on a flaky connection long after the deployment replaced it, so the
// sign-in screen showed a build that no longer existed.
const CACHE = 'mc-shell-v4';
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/apple-touch-icon.png'];

const OFFLINE_HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · The Cavern</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#080808;color:#e0ddae;font-family:monospace;text-align:center;padding:24px">
<div><p style="letter-spacing:4px;text-transform:uppercase;font-size:12px">You're offline</p><p style="opacity:.6;font-size:12px">This page hasn't been opened on this device yet. Reconnect and try again.</p>
<button onclick="location.reload()" style="margin-top:12px;background:#d7340b;color:#080808;border:0;padding:10px 18px;font-family:monospace;letter-spacing:2px;cursor:pointer">RETRY</button></div></body></html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase/Spotify/Openverse: leave alone

  // Whole-page navigations: network-first, fall back to this page's cached copy.
  // The auth page is the one exception (v4): never cached, never served from
  // cache — offline there gets the offline notice, not a stale sign-in screen.
  if (request.mode === 'navigate') {
    const isAuth = url.pathname === '/auth' || url.pathname.startsWith('/auth/');
    const offline = () => new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (!isAuth && res.ok && res.type === 'basic' && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(() => (isAuth ? offline() : caches.match(request)
          // The editor is one client page whatever its query (?view=, ?panel=, ?script=): a link
          // to a kept script's Write view opens offline from the kept editor page.
          .then((m) => m || (url.pathname === '/editor' ? caches.match(`${url.origin}/editor`) : undefined))
          .then((m) => m || offline()))),
    );
    return;
  }

  // Immutable, hashed build assets: cache-first.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
          }
          return res;
        });
      }),
    );
    return;
  }

  // Images and fonts: stale-while-revalidate.
  if (url.pathname.startsWith('/_next/image/') || /\.(png|jpe?g|svg|webp|gif|woff2?|ttf)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }

  // Same-origin API routes (/api/*): network-only, not cached.
});

// ── Keep pages for offline (lib/offline/keep.ts) ───────────────────────
// "Keep this project on this device" asks for the pages a project opens offline
// (its scripts in the editor, On set). Each page is fetched as the signed-in
// person, stored exactly as a visit would store it (a plain 200, never a
// redirect, never /auth or /api), and the build files it names are stored too,
// so the page can start with no signal, with every chunk the build loads on
// demand. Answers on the message's port with { kept, failed, filesFailed }.
const KEEPABLE = (p) => typeof p === 'string' && p.startsWith('/') && !p.startsWith('//')
  && !p.startsWith('/auth') && !p.startsWith('/api/');

// The build files a page names in its HTML. Route chunks live under
// app/(suite)/…, so parentheses are part of a path.
const STATIC_PATH = /\/_next\/static\/[^"'\s\\<>]+/g;

// Every chunk the build loads on demand (next/dynamic, import()): the webpack
// runtime names the shared ones whole and the rest as
// "static/chunks/" + (names[id] || id) + "." + hashes[id] + ".js".
// Kept too, so a panel never opened on this device still opens offline.
function lazyChunks(runtime) {
  const m = runtime.match(/"static\/chunks\/"\+\(\(\{([^}]*)\}\)\[(\w+)\]\|\|\2\)\+"\."\+\(\{([^}]*)\}\)\[\2\]\+"\.js"/);
  // Shared chunks are named whole ("8902===e?\"static/chunks/8902-<hash>.js\"").
  const named = [...runtime.matchAll(/"static\/(?:chunks|css)\/[^"]+\.(?:js|css)"/g)].map((x) => `/_next/${x[0].slice(1, -1)}`);
  const css = runtime.match(/"static\/css\/"\+\(\{([^}]*)\}\)\[\w+\]\+"\.css"/);
  if (css) for (const h of css[1].matchAll(/\d+:"([^"]+)"/g)) named.push(`/_next/static/css/${h[1]}.css`);
  if (!m) return named;
  const pairs = (src) => Object.fromEntries([...src.matchAll(/(\d+):"([^"]+)"/g)].map((p) => [p[1], p[2]]));
  const names = pairs(m[1]);
  const hashes = pairs(m[3]);
  return [...named, ...Object.keys(hashes).map((id) => `/_next/static/chunks/${names[id] || id}.${hashes[id]}.js`)];
}

async function keepPages(paths) {
  const cache = await caches.open(CACHE);
  let kept = 0;
  let failed = 0;
  let filesFailed = 0;
  const assets = new Set();
  // A bound on one request's work; anything past it is counted as not kept, never dropped silently.
  const LIMIT = 1000;
  failed += Math.max(0, paths.length - LIMIT);
  for (const p of paths.slice(0, LIMIT)) {
    if (!KEEPABLE(p)) { failed++; continue; }
    try {
      const target = new URL(p, self.location.origin);
      if (target.origin !== self.location.origin) { failed++; continue; }
      const res = await fetch(target.pathname + target.search, { credentials: 'same-origin' });
      if (!res.ok || res.redirected || res.type !== 'basic') { failed++; continue; }
      const html = await res.clone().text();
      await cache.put(p, res);
      kept++;
      for (const m of html.matchAll(STATIC_PATH)) assets.add(m[0]);
    } catch { failed++; }
  }
  const store = async (a) => {
    const hit = await cache.match(a);
    if (hit) return hit;
    const res = await fetch(a);
    if (!res.ok) throw new Error(String(res.status));
    await cache.put(a, res.clone());
    return res;
  };
  for (const a of [...assets]) {
    try {
      const res = await store(a);
      if (/\/_next\/static\/chunks\/webpack-[^/]+\.js$/.test(a)) for (const c of lazyChunks(await res.text())) assets.add(c);
    } catch { filesFailed++; }
  }
  for (const a of assets) {
    if (await cache.match(a)) continue;
    try { await store(a); } catch { filesFailed++; }
  }
  return { kept, failed, filesFailed };
}

self.addEventListener('message', (event) => {
  if (event.origin && event.origin !== self.location.origin) return;
  const d = event.data;
  if (!d || d.type !== 'mc-keep-pages' || !Array.isArray(d.paths)) return;
  const port = event.ports && event.ports[0];
  event.waitUntil(
    keepPages(d.paths)
      .then((r) => { if (port) port.postMessage(r); })
      .catch(() => { if (port) port.postMessage({ kept: 0, failed: d.paths.length, filesFailed: 0 }); }),
  );
});

// ── Push (lib/push, /api/push/dispatch) ────────────────────────────────
// A notification sent while The Cavern is closed: show it; a tap opens its
// page in the app (focusing an open window when there is one).
self.addEventListener('push', (event) => {
  let n = {};
  try { n = event.data ? event.data.json() : {}; } catch { n = { title: event.data ? event.data.text() : '' }; }
  const title = n.title || 'The Cavern';
  // The installed app's icon badge (lib/pwa/badge.ts): the unread count the server sent with the push. Best effort:
  // iOS 16.4+ and installed Chrome/Edge apps have it, and a refusal must never stop the notification from showing.
  const badge = typeof n.badge === 'number' && n.badge >= 0 ? Math.floor(n.badge) : null;
  const setBadge = () => {
    const nav = self.navigator;
    if (badge === null || !nav || !nav.setAppBadge || !nav.clearAppBadge) return Promise.resolve();
    return (badge > 0 ? nav.setAppBadge(badge) : nav.clearAppBadge()).catch(() => {});
  };
  event.waitUntil(
    Promise.all([setBadge(), self.registration.showNotification(title, {
      body: n.body || '',
      tag: n.tag || undefined,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { link: typeof n.link === 'string' && n.link.startsWith('/') && !n.link.startsWith('//') ? n.link : '/community' },
    })]),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || '/community';
  const target = new URL(link, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) return open.focus().then((w) => (w && 'navigate' in w ? w.navigate(target) : undefined));
      return self.clients.openWindow(target);
    }),
  );
});
