/** @type {import('next').NextConfig} */
const path = require('path');
const { assertPreviewNotProduction } = require('./scripts/preview-env-guard');

// When the preview-specific vars are set (Vercel Preview env), use them in
// place of the standard names so the guard below sees a non-production ref
// and the Supabase client initialises against the staging/placeholder project.
if (process.env.VERCEL_ENV === 'preview') {
  if (process.env.NEXT_PUBLIC_PREVIEW_SUPABASE_URL)
    process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_PREVIEW_SUPABASE_URL;
  if (process.env.NEXT_PREVIEW_SUPABASE_ANON_KEY)
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PREVIEW_SUPABASE_ANON_KEY;
}

// A Vercel preview must never run against the production database (ADR 0006).
assertPreviewNotProduction(process.env);

// The headers every response carries (lib/security/headers.test.ts).
// HSTS: browsers only ever use HTTPS here, for two years. nosniff: a file is
// what its type says, never run as a script. Referrer: other sites see the
// origin, never the path or a share token in it. Permissions: features the
// suite never uses are off for every frame; camera, microphone, location and
// fullscreen stay as the browser's defaults (voice rooms, capture, embeds).
const SECURITY_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'payment=(), usb=(), serial=(), hid=(), bluetooth=(), browsing-topics=()' },
];

// A Content-Security-Policy that cannot break a page: no plugins, no <base>
// rewriting every link, forms post only here; framing only by this site
// except on the embeddable share pages. (A script policy is BACKLOG 3.81.)
function frameRules(ownFramesOnly) {
  const csp = ["base-uri 'self'", "object-src 'none'", "form-action 'self'", ...ENFORCED];
  if (!ownFramesOnly) return [{ key: 'Content-Security-Policy', value: csp.join('; ') }];
  return [
    { key: 'Content-Security-Policy', value: [...csp, "frame-ancestors 'self'"].join('; ') },
    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  ];
}

// The script policy, stage one (BACKLOG 3.81): Report-Only, so nothing is ever blocked. It names where scripts, connections,
// frames and workers may come from, only for what the browser itself loads (the evidence for each host is in
// routing-and-surface.md › Headers), and sends every miss to /api/csp-report. Server-side calls (Google, Geoapify, Wikipedia…)
// are not the browser's and are not listed. Inline scripts are still allowed (the theme script, Next's own), and images and media
// are left out on purpose: people paste any address there.
const FRAME_HOSTS = ['https://sdk.scdn.co', 'https://open.spotify.com', 'https://www.youtube-nocookie.com', 'https://player.vimeo.com', 'https://drive.google.com'];
const PRODUCTION_SUPABASE_URL = 'https://fxsryglwpwcqkfjljbrm.supabase.co';
function reportOnlyCsp(supabaseUrl) {
  // REST, Auth and Storage on the project's origin, Realtime on the same host as a websocket (ws for a local http stack).
  const api = new URL(supabaseUrl || PRODUCTION_SUPABASE_URL);
  const socket = `${api.protocol === 'http:' ? 'ws:' : 'wss:'}//${api.host}`;
  return [
    "script-src 'self' 'unsafe-inline' https://sdk.scdn.co",
    `connect-src 'self' ${api.origin} ${socket} https://api.spotify.com https://accounts.spotify.com https://*.spotify.com wss://*.spotify.com https://*.scdn.co https://api.open-meteo.com https://api.pwnedpasswords.com`,
    `frame-src 'self' ${FRAME_HOSTS.join(' ')}`,
    "worker-src 'self'",
    'report-uri /api/csp-report',
  ].join('; ');
}

// Stage two (BACKLOG 3.81): the part that is proven against the app is enforced. A script, frame or worker from a host that is not
// on the list is refused. `connect-src` stays report-only (the finishing step's file check fetches whatever address was linked),
// and inline scripts stay allowed until there is a nonce.
function enforcedScriptPolicy({ dev, preview }) {
  const script = ["'self'", "'unsafe-inline'", 'https://sdk.scdn.co'];
  const frame = ["'self'", ...FRAME_HOSTS];
  if (dev) script.push("'unsafe-eval'"); // `next dev` evaluates its hot-reload modules; a production build does not
  if (preview) { script.push('https://vercel.live'); frame.push('https://vercel.live'); } // Vercel's preview toolbar
  return [`script-src ${script.join(' ')}`, `frame-src ${frame.join(' ')}`, "worker-src 'self'", 'report-uri /api/csp-report'];
}
const ENFORCED = enforcedScriptPolicy({ dev: process.env.NODE_ENV === 'development', preview: process.env.VERCEL_ENV === 'preview' });

const REPORT_ONLY = { key: 'Content-Security-Policy-Report-Only', value: reportOnlyCsp(process.env.NEXT_PUBLIC_SUPABASE_URL) };

const nextConfig = {
  reactStrictMode: true,
  // Pin the tracing/build root to this project. Without it, Next walks up the
  // filesystem looking for lockfiles and can select a parent directory (e.g. a
  // stray package-lock.json in the user's home folder) as the workspace root,
  // which mis-scopes file tracing and the build cache.
  outputFileTracingRoot: path.join(__dirname),
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'i.scdn.co' },
      { protocol: 'https', hostname: 'cdn.discordapp.com' },
      {
        protocol: 'https',
        hostname: process.env.NEXT_PUBLIC_SUPABASE_URL
          ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
          : 'fxsryglwpwcqkfjljbrm.supabase.co',
      },
    ],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  // Opt-in bundle attribution (scripts/bundle-attribution.mjs): with BUNDLE_STATS=1 the client compile writes
  // .next/bundle-stats.json (module sizes per chunk). Off by default: no build, CI or deploy sets it.
  webpack(config, { isServer }) {
    if (process.env.BUNDLE_STATS === '1' && !isServer) {
      config.plugins.push({
        apply(compiler) {
          compiler.hooks.done.tap('bundle-stats', (stats) => {
            const json = stats.toJson({ all: false, chunks: true, chunkModules: true, modules: true, ids: true, nestedModules: true, dependentModules: true, chunkModulesSpace: Infinity, nestedModulesSpace: Infinity, modulesSpace: Infinity, chunkRelations: false });
            const slim = json.chunks.map((c) => ({ id: c.id, files: c.files, modules: (c.modules ?? []).flatMap((m) => (m.modules ?? [m]).map((x) => [x.name || x.identifier || x.nameForCondition, x.size])) }));
            compiler.outputFileSystem.writeFile(path.join(__dirname, '.next', 'bundle-stats.json'), JSON.stringify(slim), () => {});
          });
        },
      });
    }
    return config;
  },
  // No "X-Powered-By: Next.js": it only tells a scanner which exploits to try.
  poweredByHeader: false,
  // Security headers (routing-and-surface.md › Headers). Every page gets the
  // baseline; only this site may frame its pages (the split screen does;
  // nobody else can: clickjacking). Public share pages and media permalinks
  // stay embeddable, so they get the baseline without the frame rules.
  async headers() {
    return [
      { source: '/((?!p/|s/|shared/|m/).*)', headers: [...SECURITY_HEADERS, ...frameRules(true), REPORT_ONLY] },
      { source: '/(p|s|shared|m)/:path*', headers: [...SECURITY_HEADERS, ...frameRules(false), REPORT_ONLY] },
    ];
  },
};

module.exports = nextConfig;
module.exports.SECURITY_HEADERS = SECURITY_HEADERS;
module.exports.reportOnlyCsp = reportOnlyCsp;
module.exports.enforcedScriptPolicy = enforcedScriptPolicy;

