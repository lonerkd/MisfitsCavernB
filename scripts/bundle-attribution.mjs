#!/usr/bin/env node
// Per-route client bundle attribution (opt-in; never part of the default build or CI).
//
//   BUNDLE_STATS=1 npm run build        # next.config.js then writes .next/bundle-stats.json
//   node scripts/bundle-attribution.mjs [--route /editor] [--top 10] [--json]
//
// For each route it takes the same first-load chunk set as scripts/bundle-budget.mjs, gzips each chunk, and splits that
// chunk's gzipped bytes across the modules inside it in proportion to their source size, then groups by package
// (node_modules/<pkg>) or by source folder (two path segments). Proportional gzip is an estimate: the route total is exact,
// the split between contributors is not.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const next = path.join(root, '.next');
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : fallback; };
const top = Number(arg('--top', 10));
const only = arg('--route', null);

const statsPath = path.join(next, 'bundle-stats.json');
if (!existsSync(statsPath)) { console.error('No .next/bundle-stats.json: build with BUNDLE_STATS=1 npm run build first.'); process.exit(1); }
const stats = JSON.parse(readFileSync(statsPath, 'utf8'));
const byFile = new Map();
for (const c of stats) for (const f of c.files) byFile.set(f, c);

const rootMain = JSON.parse(readFileSync(path.join(next, 'build-manifest.json'), 'utf8')).rootMainFiles ?? [];
const routes = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { walk(full); continue; }
    if (e.name !== 'page_client-reference-manifest.js') continue;
    const sandbox = {}; sandbox.globalThis = sandbox;
    vm.runInNewContext(readFileSync(full, 'utf8'), sandbox);
    for (const [key, m] of Object.entries(sandbox.__RSC_MANIFEST ?? {})) {
      if (!key.endsWith('/page')) continue;
      const route = key.slice(0, -'/page'.length).replace(/\/\([^)]+\)/g, '') || '/';
      const mods = Object.values(m.clientModules ?? {}).flatMap((x) => x.chunks ?? []).filter((c) => typeof c === 'string' && c.endsWith('.js')).map((c) => decodeURIComponent(c.replace(/^\/_next\//, '')));
      routes.push([route, [...new Set([...rootMain, ...Object.values(m.entryJSFiles ?? {}).flat(), ...mods])]]);
    }
  }
};
walk(path.join(next, 'server', 'app'));

const gzCache = new Map();
const gz = (f) => { if (!gzCache.has(f)) gzCache.set(f, gzipSync(readFileSync(path.join(next, f))).length); return gzCache.get(f); };

function owner(name) {
  const n = (name || 'runtime').replace(/^.*!/, '').replace(/^\.\//, '').replace(/\?.*$/, '');
  const nm = n.lastIndexOf('node_modules/');
  if (nm > -1) { const rest = n.slice(nm + 13).split('/'); return rest[0].startsWith('@') ? `${rest[0]}/${rest[1]}` : rest[0]; }
  const seg = n.split('/').filter((s) => !/^\(.*\)$/.test(s));
  return seg.length > 2 ? `${seg[0]}/${seg[1]}` : seg.join('/');
}

function attribute(files) {
  const owners = new Map(); let total = 0; let unmapped = 0;
  for (const f of files) {
    const bytes = gz(f); total += bytes;
    const c = byFile.get(f);
    const sum = c ? c.modules.reduce((s, [, size]) => s + size, 0) : 0;
    if (!c || !sum) { unmapped += bytes; continue; }
    for (const [name, size] of c.modules) {
      const o = owner(name);
      owners.set(o, (owners.get(o) ?? 0) + (bytes * size) / sum);
    }
  }
  return { total, unmapped, rows: [...owners].sort((a, b) => b[1] - a[1]) };
}

const kb = (b) => (b / 1024).toFixed(1);
const out = [];
const sel = routes.filter(([r]) => (only ? r === only : true)).map(([route, files]) => ({ route, ...attribute(files) })).sort((a, b) => b.total - a.total);
for (const r of only ? sel : sel.slice(0, 6)) {
  out.push({ route: r.route, totalKb: +kb(r.total), unmappedKb: +kb(r.unmapped), top: r.rows.slice(0, top).map(([name, b]) => ({ name, kb: +kb(b) })) });
}
if (process.argv.includes('--json')) { console.log(JSON.stringify(out, null, 1)); process.exit(0); }
for (const r of out) {
  console.log(`\n${r.route}  ${r.totalKb} kB gz first load (${r.unmappedKb} kB not mapped)`);
  r.top.forEach((t, i) => console.log(`  ${String(i + 1).padStart(2)}. ${String(t.kb).padStart(6)} kB  ${t.name}`));
}
