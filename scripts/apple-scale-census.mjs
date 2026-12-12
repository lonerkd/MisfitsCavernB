// The Apple scale census (Run C, ISLAND-SWITCHING §8): geometry is read,
// never assumed — this counts how the suite actually reads it, so the audit
// is reproducible and the ratchet test (lib/os/apple-scale.test.ts) can hold
// the line. Static census only; per-page chrome height on a running app is
// measured by scripts/mobile-audit.mjs (chromePx / chromePct per route).
//   node scripts/apple-scale-census.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['app', 'components', 'lib'];

export function sourceFiles(root = process.cwd()) {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      const rel = join(dir, e.name);
      if (e.isDirectory()) walk(rel);
      else if (/\.(ts|tsx|css)$/.test(e.name) && !e.name.includes('.test.')) out.push(rel);
    }
  };
  for (const r of ROOTS) walk(r);
  return out;
}

export function census(root = process.cwd()) {
  const files = sourceFiles(root).map((p) => [p, readFileSync(join(root, p), 'utf8')]);
  const count = (re) => files.reduce((n, [, s]) => n + (s.match(re) ?? []).length, 0);
  const breakpoints = {};
  for (const [, s] of files) {
    for (const m of s.matchAll(/@media[^{]*?(?:max|min)-(?:width|height):\s*(\d+)px/g)) {
      breakpoints[m[1]] = (breakpoints[m[1]] ?? 0) + 1;
    }
  }
  // Fixed surfaces in a file that never reads a safe-area inset or a chrome
  // token: the anchor-matrix suspects (scrims and full-bleed veils are fine
  // fixed; anything with content at an edge must derive from the insets).
  const fixedWithoutInset = files
    .filter(([, s]) => /position:\s*'fixed'|position:\s*fixed/.test(s)
      && !/safe-area|--mc-safe|--mc-chrome|--mc-dock|--mc-pill|--taskbar-height|--island-height|--kb|--vvh/.test(s))
    .map(([p]) => p);
  // CSS height/min-height declarations under Apple's 44 pt. The coarse rule
  // in globals.css lifts buttons/roles to --mc-touch, so these are the desk
  // sizes; the count may only shrink as surfaces adopt the control scale.
  let smallHeights = 0;
  for (const [p, s] of files) {
    if (!p.endsWith('.css')) continue;
    for (const m of s.matchAll(/(?:min-height|height):\s*(\d+)px/g)) if (Number(m[1]) < 44) smallHeights += 1;
  }
  return {
    files: files.length,
    vh: count(/\d(?:\.\d+)?vh\b/g),
    dvh: count(/\d(?:\.\d+)?dvh\b/g),
    svh: count(/\d(?:\.\d+)?svh\b/g),
    safeArea: count(/safe-area-inset/g),
    chromeRoomMagic: count(/\b76px\b/g),
    fixed: count(/position:\s*'fixed'|position:\s*fixed/g),
    fixedWithoutInset,
    breakpoints,
    smallHeights,
  };
}

// The workspace model: what the resting chrome reserves per form factor,
// from the tokens (globals.css) and islandReserve (lib/island/scale.ts).
// Insets are the device's; the reserve is ours. Workspace = viewport minus
// safe-top minus chrome room minus safe-bottom.
export const FORM_FACTORS = [
  { name: 'iPhone portrait (Dynamic Island)', width: 393, height: 852, safeTop: 59, safeBottom: 34, chromeRoom: 76 },
  { name: 'iPhone landscape (Dynamic Island rail)', width: 852, height: 393, safeTop: 0, safeBottom: 21, chromeRoom: 64 },
  { name: 'iPhone SE portrait (no insets)', width: 375, height: 667, safeTop: 20, safeBottom: 0, chromeRoom: 76 },
  { name: 'iPad portrait', width: 820, height: 1180, safeTop: 24, safeBottom: 20, chromeRoom: 70 },
  { name: 'Desktop', width: 1440, height: 900, safeTop: 0, safeBottom: 0, chromeRoom: 70 },
];

export function workspace(f) {
  const px = f.height - f.safeTop - f.chromeRoom - f.safeBottom;
  return { px, pct: Math.round((px / f.height) * 1000) / 10 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const c = census();
  console.log(JSON.stringify(c, null, 1));
  for (const f of FORM_FACTORS) {
    const w = workspace(f);
    console.log(`${f.name}: workspace ${w.px}px of ${f.height} (${w.pct}%)`);
  }
}
