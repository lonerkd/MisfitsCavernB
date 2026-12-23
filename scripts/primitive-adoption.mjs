#!/usr/bin/env node
// The primitive-adoption ratchet (design upgrade Wave 2).
//
// The suite hand-rolled ~1,500 raw <button>/<input>/<select>/<textarea>
// because the primitives spoke a foreign language; now they speak the
// suite's, so the count may only shrink. This script counts raw controls
// outside components/ui (where the primitives themselves live) per file;
// scripts/primitive-adoption-baseline.json holds the allowed counts, the
// test beside this file fails when a file grows past its allowance, and
// the PR gate fails when the baseline itself grows. Migrating a surface
// to <Button>/<Input>/<Select>/<Textarea> shrinks its row; deleting the
// row is the goal.
//
//   node scripts/primitive-adoption.mjs            print the census
//   node scripts/primitive-adoption.mjs --write    record a shrunken baseline (refuses to grow one)
//
// If Wave 1's design census lands, this count folds into it and this file
// retires; until then it stands alone in the mobile-audit ratchet's shape.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export const BASELINE_PATH = 'scripts/primitive-adoption-baseline.json';
const ROOTS = ['app', 'components'];
const TAGS = ['button', 'input', 'select', 'textarea'];

/** Raw controls in one source text. <motion.button> is a raw button too. */
export function countRawControls(src) {
  const counts = {};
  for (const tag of TAGS) {
    const re = new RegExp(`<(?:motion\\.)?${tag}(?=[\\s>/])`, 'g');
    const n = (src.match(re) ?? []).length;
    if (n) counts[tag] = n;
  }
  return counts;
}

function walk(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (entry.name.endsWith('.tsx') && !entry.name.includes('.test.')) out.push(path);
  }
  return out;
}

/** Per-file raw-control counts across app/ + components/, minus components/ui. */
export function census(root = process.cwd()) {
  const files = {};
  for (const dir of ROOTS) {
    for (const path of walk(join(root, dir), [])) {
      const rel = relative(root, path).split('\\').join('/');
      if (rel.startsWith('components/ui/')) continue;
      const counts = countRawControls(readFileSync(path, 'utf8'));
      if (Object.keys(counts).length) files[rel] = counts;
    }
  }
  return Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
}

export function totals(files) {
  const t = { button: 0, input: 0, select: 0, textarea: 0, all: 0 };
  for (const counts of Object.values(files)) {
    for (const tag of TAGS) { t[tag] += counts[tag] ?? 0; t.all += counts[tag] ?? 0; }
  }
  return t;
}

/** Rows where current exceeds the baseline (a file the baseline lacks is allowed 0). */
export function growth(current, baseline) {
  const grew = [];
  for (const [file, counts] of Object.entries(current)) {
    for (const tag of TAGS) {
      const allowed = baseline[file]?.[tag] ?? 0;
      if ((counts[tag] ?? 0) > allowed) grew.push(`${file} › <${tag}> (${allowed} → ${counts[tag]})`);
    }
  }
  return grew;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const current = census();
  const t = totals(current);
  console.log(`raw controls outside components/ui: ${t.all} (button ${t.button}, input ${t.input}, select ${t.select}, textarea ${t.textarea}) in ${Object.keys(current).length} files`);
  if (process.argv.includes('--write')) {
    let raw = null;
    try { raw = readFileSync(BASELINE_PATH, 'utf8'); } catch { /* no baseline yet */ }
    if (raw !== null) {
      const baseline = JSON.parse(raw);
      const grew = growth(current, baseline);
      if (grew.length) {
        console.error(`Refusing to record a grown baseline:\n  ${grew.slice(0, 10).join('\n  ')}\nMigrate the new raw controls to the primitives instead.`);
        process.exit(1);
      }
    }
    writeFileSync(BASELINE_PATH, `${JSON.stringify(current, null, 2)}\n`);
    console.log(`baseline written: ${BASELINE_PATH}`);
  }
}
