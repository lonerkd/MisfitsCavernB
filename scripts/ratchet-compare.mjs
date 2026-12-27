#!/usr/bin/env node
// The census ratchets, judged against the merge base (not against a committed file).
//
// The design census and the primitive-adoption baseline are ceilings that only move down. Judging a pull
// request against the committed files made every PR that removed a raw control rewrite the same generated
// lines, so two such PRs always conflicted, and a PR that was only behind `main` failed for main's changes.
// Here a PR is judged against the tree it branched from: it may not raise any count the census keeps, per key
// (design census) or per file and tag (raw controls), and it never has to touch the generated files. The
// committed files stay as the suite-wide ceiling the tests check; whoever next runs `npm run design:census` and
// `node scripts/primitive-adoption.mjs --write` records the shrinks.
//
//   node scripts/ratchet-compare.mjs --base <sha> --head <sha>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { census as designCensus, growth as designGrowth, readRepo } from './design-census.mjs';
import { census as adoptionCensus, growth as adoptionGrowth } from './primitive-adoption.mjs';

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();

/** What a pull request raised, against the counts of the tree it branched from. */
export function risen(baseCounts, headCounts) {
  const design = designGrowth(baseCounts.design, headCounts.design).map((k) => `${k} (${baseCounts.design[k] ?? 0} → ${headCounts.design[k]})`);
  const rawControls = adoptionGrowth(headCounts.adoption, baseCounts.adoption);
  return { design, rawControls };
}

/** The two censuses of a checked-out tree. */
export function countsOf(root) {
  const { files, suppressions } = readRepo(root);
  return { design: designCensus(files, suppressions), adoption: adoptionCensus(root) };
}

/** The censuses of a git ref, read from a throwaway export of just the folders they count. */
export function countsAt(ref, cwd = process.cwd()) {
  const dir = mkdtempSync(join(tmpdir(), 'ratchet-'));
  try {
    mkdirSync(dir, { recursive: true });
    const present = git(cwd, 'ls-tree', '--name-only', ref).split('\n').filter((n) => ['app', 'components', 'lib', 'eslint-suppressions.json'].includes(n));
    const tar = execFileSync('git', ['archive', ref, ...present], { cwd, maxBuffer: 1 << 29 });
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
    return countsOf(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function judge(base, head, cwd = process.cwd()) {
  const mergeBase = git(cwd, 'merge-base', base, head);
  const r = risen(countsAt(mergeBase, cwd), countsAt(head, cwd));
  const lines = [];
  if (r.design.length) lines.push(`design census rose since the branch point: ${r.design.join(', ')}. Fix the new improvisation instead of recording it.`);
  if (r.rawControls.length) lines.push(`raw controls rose since the branch point: ${r.rawControls.slice(0, 8).join('; ')}${r.rawControls.length > 8 ? '; …' : ''}. Use the primitive from components/ui.`);
  return { ok: lines.length === 0, mergeBase, lines };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  const base = arg('--base'); const head = arg('--head');
  if (!base || !head) { console.error('usage: ratchet-compare.mjs --base <sha> --head <sha>'); process.exit(2); }
  const { ok, mergeBase, lines } = judge(base, head);
  if (!ok) { console.error(`FAIL  census-no-rise (against ${mergeBase.slice(0, 9)})\n  ${lines.join('\n  ')}`); process.exit(1); }
  console.log(`ok    census-no-rise (against ${mergeBase.slice(0, 9)})`);
}
