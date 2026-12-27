#!/usr/bin/env node
// The design census: counts the improvisation the design upgrade is burning
// down (literal colours, off-scale spacing, raw controls, shadow recipes,
// icon sizes, sub-11px type, design suppressions), committed to
// .cavern-intelligence/design-census.json. The test beside this file fails
// when the committed numbers are stale, and says so differently when a
// number grew: growth is the thing the ratchet exists to stop, so a census
// refresh may only ever record a shrink (or a deliberate, reviewed change
// to what is counted). Same wiring as island-coverage: `npm run
// design:census` regenerates, CI never writes.
//
//   node scripts/design-census.mjs           print the current census
//   node scripts/design-census.mjs --write   write the committed census
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export const CENSUS_FILE = '.cavern-intelligence/design-census.json';

// The admitted scales (design-tokens.md). Spacing is the 2px grid the suite
// actually uses; icons are 12/14/16/20 plus the 28px display size.
export const SPACING_SCALE = [2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48];
export const ICON_SCALE = [12, 14, 16, 20, 28];

function walk(root, dir, exts, out = []) {
  const abs = join(root, dir);
  if (!existsSync(abs)) return out;
  for (const name of readdirSync(abs)) {
    const p = join(abs, name);
    if (statSync(p).isDirectory()) {
      if (name !== 'node_modules' && name !== '.next') walk(root, join(dir, name), exts, out);
    } else if (exts.some((e) => name.endsWith(e)) && !name.includes('.test.')) {
      out.push(relative(root, p).split('\\').join('/'));
    }
  }
  return out;
}

const count = (text, re) => (text.match(re) ?? []).length;

/** files: Map<path, text> for app/, components/, lib/ (tests excluded). */
export function census(files, suppressions) {
  const paths = [...files.keys()].sort();
  const tsx = paths.filter((p) => /^(app|components)\//.test(p) && /\.tsx?$/.test(p));
  const css = paths.filter((p) => /^(app|components)\//.test(p) && p.endsWith('.css') && p !== 'app/globals.css');
  const lib = paths.filter((p) => p.startsWith('lib/') && /\.tsx?$/.test(p));
  const text = (list) => list.map((p) => files.get(p)).join('\n');
  const tsxText = text(tsx);
  const cssText = text(css);
  const libText = text(lib);
  const globals = files.get('app/globals.css') ?? '';

  // Literal colours: a hex or a numeric rgb()/rgba() written out instead of
  // a token. rgba(var(--ink-rgb), …) is a token tint and does not count.
  const literalColours = (t) => count(t, /#[0-9a-fA-F]{3,8}\b/g) + count(t, /rgba?\(\s*\d/g);

  // Off-scale spacing: numeric padding/margin/gap values and the px parts of
  // string padding/margin in TSX, plus px parts of spacing declarations in
  // CSS modules. 0 and the admitted scale do not count.
  const scale = new Set(SPACING_SCALE);
  let offScaleSpacing = 0;
  const spacingValue = (v) => { if (v !== 0 && !scale.has(v)) offScaleSpacing++; };
  for (const m of tsxText.matchAll(/\b(?:padding|margin|gap|rowGap|columnGap)(?:Top|Bottom|Left|Right|Block|Inline)?\s*:\s*(\d+(?:\.\d+)?)\b/g)) spacingValue(Number(m[1]));
  for (const m of tsxText.matchAll(/\b(?:padding|margin)\s*:\s*'([^']+)'/g)) for (const px of m[1].matchAll(/(\d+(?:\.\d+)?)px/g)) spacingValue(Number(px[1]));
  for (const m of cssText.matchAll(/\b(?:padding|margin|gap|row-gap|column-gap)(?:-(?:top|bottom|left|right|block|inline))?\s*:\s*([^;]+);/g)) {
    for (const px of m[1].matchAll(/(\d+(?:\.\d+)?)px/g)) spacingValue(Number(px[1]));
  }

  // Raw controls outside components/ui: the primitive-adoption debt Wave 2
  // burns down. Counted now so it can only shrink from here.
  const rawOutsideUi = (tag) => tsx
    .filter((p) => !p.startsWith('components/ui/'))
    .reduce((n, p) => n + count(files.get(p), new RegExp(`<${tag}[\\s>]`, 'g')), 0);

  // Shadow recipes: distinct boxShadow/box-shadow values.
  const shadows = new Set();
  let shadowDeclarations = 0;
  for (const m of tsxText.matchAll(/boxShadow:\s*'([^']+)'/g)) { shadows.add(m[1]); shadowDeclarations++; }
  for (const m of cssText.matchAll(/box-shadow:\s*([^;]+);/g)) { shadows.add(m[1].trim()); shadowDeclarations++; }

  // Icon sizes: lucide size={n}. Off-scale is anything outside ICON_SCALE.
  const iconSizes = new Set();
  let iconDeclarations = 0;
  let offScaleIcons = 0;
  for (const m of tsxText.matchAll(/\bsize=\{(\d+(?:\.\d+)?)\}/g)) {
    iconSizes.add(m[1]); iconDeclarations++;
    if (!ICON_SCALE.includes(Number(m[1]))) offScaleIcons++;
  }

  // Border/tint alpha soup: distinct alphas hand-mixed from the ink/fg rgb
  // tokens. The token scale is hairline/line/strong/fill (design-tokens.md).
  const tintAlphas = new Set();
  for (const m of `${tsxText}\n${cssText}`.matchAll(/rgba\(var\(--(?:ink|fg)-rgb\),\s*([\d.]+)\)/g)) tintAlphas.add(m[1]);

  // Tokens defined in globals but used nowhere (outside globals, or by
  // another token inside it). A defined-but-unused token is a lie in the doc.
  const defined = new Set([...globals.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const outside = `${tsxText}\n${cssText}\n${libText}`;
  // Scale vocabulary (spacing/motion/icon/shadow/display steps, the type
  // floor, the ambient triple themes publish) is defined for adoption by
  // later waves; an unused step is not a lie in the doc. Everything else
  // defined-but-unused counts.
  const scaleVocabulary = /^--(s-\d+|dur(-fast|-med|-slow|-slower)?|ease-(expo|spring|disc)|blur-(sm|md|lg|island)|icon-(xs|sm|md|lg|display|stroke)|shadow-[1-4]|shadow-glow|display-[1-4]|mc-min-font|ambient-[rgb]|(accent|secondary|ok|warn|info|danger|violet)-rgb)$/;
  let deadTokens = 0;
  for (const tok of defined) {
    if (scaleVocabulary.test(tok)) continue;
    const used = new RegExp(`${tok}(?![a-z0-9-])`).test(outside)
      || new RegExp(`var\\(\\s*${tok}(?![a-z0-9-])`).test(globals);
    if (!used) deadTokens++;
  }

  const designSuppressions = Object.values(suppressions ?? {})
    .reduce((n, rules) => n + (rules['no-restricted-syntax']?.count ?? 0), 0);
  const suppressionsTotal = Object.values(suppressions ?? {})
    .reduce((n, rules) => n + Object.values(rules).reduce((m, v) => m + (v?.count ?? 0), 0), 0);

  return {
    literalColoursTsx: literalColours(tsxText),
    literalColoursCss: literalColours(cssText),
    literalColoursLib: literalColours(libText),
    accentLiterals: count(`${tsxText}\n${cssText}\n${libText}`, /rgba\(\s*232\s*,\s*67\s*,\s*26\s*,|#e8431a\b/gi),
    scrimLiterals: count(`${tsxText}\n${cssText}`, /rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\.[3-9]/g),
    offScaleSpacing,
    rawButton: rawOutsideUi('button'),
    rawInput: rawOutsideUi('input'),
    rawSelect: rawOutsideUi('select'),
    rawTextarea: rawOutsideUi('textarea'),
    shadowRecipes: shadows.size,
    shadowDeclarations,
    iconSizes: iconSizes.size,
    iconDeclarations,
    offScaleIcons,
    tintAlphas: tintAlphas.size,
    sub11FontSizes: count(`${tsxText}\n${cssText}`, /max\((?:[0-9]|10)(?:\.\d+)?px,\s*var\(--mc-min-font/g)
      + count(tsxText, /fontSize:\s*'(?:[0-9]|10)(?:\.\d+)?px'/g),
    remFontSizes: new Set([...`${tsxText}\n${cssText}`.matchAll(/font-?[Ss]ize:\s*'?([\d.]+)rem/g)].map((m) => m[1])).size,
    deadTokens,
    // Loading-system drift (owner, Dec 11, 2026): ad-hoc loaders outside the
    // primitives (components/ui + brand) and text-only waits. Shrink-only.
    adHocLoaders: count(tsx.filter((x) => !x.startsWith('components/ui/') && !x.startsWith('components/brand/')).map((x) => files.get(x)).join('\n'), /s\.spinner|animate-pulse|animate-spin/g),
    // Caps counts too: the hub gate said the bare caps word on a void and
    // this regex walked straight past it (Dec 12).
    textOnlyLoading: count(tsxText, /Loading…|(?<![\w-])LOADING(?![\w-])/g),
    // A lone slab standing for a whole surface (height 160+ in one block):
    // content-shaped composition or SkeletonList instead (Dec 12).
    loneSlabs: count(tsxText, /<Skeleton height=\{(?:1[6-9]\d|[2-9]\d\d)\}/g),
    // Hand-rolled skeleton blocks outside the primitive (3.68 slice 3): every
    // ghost composes <Skeleton> so radius, a11y and the shimmer stay one dialect.
    adHocSkeletons: count(tsx.filter((x) => !x.startsWith('components/ui/')).map((x) => files.get(x)).join('\n'), /className=(?:"[^"]*\bskeleton\b|\{['`][^'`]*\bskeleton\b|\{cx\('skeleton'|\{t\.skeleton\})/g),
    // Motion/blur drift (design pass, Dec 12 2026): bare duration literals
    // in transition/animation declarations and hard-coded blur radii.
    // Tokens (--dur-*, --blur-*) and lib/ui/motion.ts are the vocabulary;
    // these counts may only shrink.
    bareDurations: count(`${tsxText}\n${cssText}`, /(?:transition|animation)[^;{}]*?\b\d+(?:\.\d+)?(?:ms|s)\b/g),
    blurRadii: count(`${tsxText}\n${cssText}`, /blur\(\d+(?:\.\d+)?px\)/g),
    // Ease/framer/stroke drift (design pass §1/§6): cubic-bezier re-typed
    // instead of --ease-*, the framer expo array re-typed instead of
    // EASE_EXPO, bare framer duration numbers instead of DUR, and icon
    // stroke widths outside the two voices (1.5 chrome, 2 content;
    // 3 reserved for tiny check glyphs). Shrink-only.
    easeLiterals: count(`${tsxText}\n${cssText}`, /cubic-bezier\([^)]+\)/g)
      + count(tsxText, /ease:\s*\[0\.16,\s*1,\s*0\.3,\s*1\]/g),
    framerDurations: count(tsxText, /duration:\s*0?\.\d+/g),
    iconStrokeLiterals: [...tsxText.matchAll(/strokeWidth=\{(\d+(?:\.\d+)?)\}/g)]
      .filter((m) => ![1.5, 2, 3].includes(Number(m[1]))).length,
    // Em dashes in what a person reads (copy rule 2, design-language.md): lines of TSX that are not comments or logs.
    emDashesInUi: tsxText.split('\n').filter((l) => l.includes('\u2014') && !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l) && !l.includes('console.')).length,
    designSuppressions,
    suppressionsTotal,
  };
}

export function readRepo(root) {
  const files = new Map();
  for (const dir of ['app', 'components', 'lib']) {
    for (const p of walk(root, dir, ['.ts', '.tsx', '.css'])) files.set(p, readFileSync(join(root, p), 'utf8'));
  }
  const supPath = join(root, 'eslint-suppressions.json');
  const suppressions = existsSync(supPath) ? JSON.parse(readFileSync(supPath, 'utf8')) : {};
  return { files, suppressions };
}

export function renderCensus(c) {
  return `${JSON.stringify(c, null, 2)}\n`;
}

/** Keys whose count grew against the committed census. */
export function growth(committed, current) {
  return Object.keys(current).filter((k) => (current[k] ?? 0) > (committed?.[k] ?? 0));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.cwd();
  const { files, suppressions } = readRepo(root);
  const current = census(files, suppressions);
  if (process.argv.includes('--write')) {
    writeFileSync(join(root, CENSUS_FILE), renderCensus(current));
    console.log(`wrote ${CENSUS_FILE}`);
  }
  console.log(renderCensus(current));
}
