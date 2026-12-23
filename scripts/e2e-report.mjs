#!/usr/bin/env node
// Tell someone when a scheduled e2e run is red, and clear the board when it is green again.
//
//   node scripts/e2e-report.mjs failure   (env: SUITE=smoke|full, SHARD, RUN_URL)
//   node scripts/e2e-report.mjs resolve   (env: SUITE=smoke|full, RUN_URL)
//
// One open tracking issue per suite (`smoke-red` / `e2e-red`), commented per failing run with the
// failing specs named, deduped by signature so the same breakage does not comment every run, and
// closed by the next green run. The smoke core is supposed to always be green, so its issue is
// alarm-grade; the full suite's is a tracking issue (RULES.md makes it the next session's first task).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const SUITES = {
  smoke: {
    label: 'smoke-red',
    title: 'The smoke core is red',
    intro: 'The smoke-core journeys failed on main. These are the doors everyone walks through — sign-in, opening a project, writing, sharing, the island — and they are supposed to always be green, so treat this as an alarm, not a backlog item. Reproduce the failing spec alone first. A green smoke run closes this issue by itself.',
  },
  full: {
    label: 'e2e-red',
    title: 'The scheduled e2e is red',
    intro: 'The scheduled journeys failed on main. Fixing this comes before the backlog (RULES.md). Reproduce the failing spec alone first: most past failures were a real defect, a few were a missing wait; a spec that only fails under load is a bug in the spec, fix the wait, do not retry it away. A green scheduled run closes this issue by itself.',
  },
};

/**
 * The specs that failed every attempt, from Playwright's per-test result folders (CI retries once, and keeps a folder
 * per failed attempt). A first-attempt folder with no `-retry1` beside it passed on retry: it is flaky, not failing,
 * and is listed only when nothing failed outright.
 */
export function failingSpecs(dir = 'test-results') {
  if (!existsSync(dir)) return [];
  const folders = readdirSync(dir).filter((f) => !f.startsWith('.')).sort();
  const hard = folders.filter((f) => /-retry\d+$/.test(f)).map((f) => f.replace(/-retry\d+$/, ''));
  const names = hard.length ? [...new Set(hard)] : folders;
  return names.length > 20 ? [...names.slice(0, 20), `+${names.length - 20} more`] : names;
}

export const signature = (suite, shard, specs) =>
  `<!-- e2e-sig: suite=${suite} shard=${shard} specs=${specs.join(',') || '(see the run log)'} -->`;

/** Comment unless a recent comment already carries this exact signature. */
export const shouldComment = (recentBodies, sig) => !recentBodies.some((b) => (b ?? '').includes(sig));

const gh = (args, input) => execFileSync('gh', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });
const json = (args) => JSON.parse(gh(args) || '[]');

function openIssue(label) {
  return json(['issue', 'list', '--label', label, '--state', 'open', '--json', 'number'])[0]?.number;
}

function failure(suite, shard, runUrl) {
  const { label, title, intro } = SUITES[suite];
  try { gh(['label', 'create', label, '--color', 'B60205', '--description', `the scheduled ${suite} e2e is red: first task of the next session`]); } catch { /* already exists */ }
  const specs = failingSpecs();
  const sig = signature(suite, shard, specs);
  const line = `- ${new Date().toISOString().slice(0, 16).replace('T', ' ')}Z ${suite} part ${shard} failed: ${runUrl}\n  failing: ${specs.join(', ') || '(see the run log)'}\n${sig}`;
  const n = openIssue(label);
  if (!n) {
    console.log(gh(['issue', 'create', '--label', label, '--title', title, '--body', `${intro}\n\n${line}`]).trim());
    return;
  }
  const view = json(['issue', 'view', String(n), '--json', 'body,comments']);
  const recent = [view.body, ...view.comments.slice(-5).map((c) => c.body)];
  if (!shouldComment(recent, sig)) {
    console.log(`same failure signature already on #${n}; not commenting again`);
    return;
  }
  gh(['issue', 'comment', String(n), '--body', line]);
  console.log(`commented on #${n}`);
}

function resolve(suite, runUrl) {
  const n = openIssue(SUITES[suite].label);
  if (!n) { console.log(`no open ${SUITES[suite].label} issue; nothing to resolve`); return; }
  gh(['issue', 'comment', String(n), '--body', `Green again: the scheduled ${suite} journeys passed on main (${runUrl}). Closing; a future failure opens a fresh issue.`]);
  gh(['issue', 'close', String(n), '--reason', 'completed']);
  console.log(`closed #${n}`);
}

function main() {
  const [mode] = process.argv.slice(2);
  const suite = process.env.SUITE || 'full';
  if (!SUITES[suite]) { console.error(`unknown SUITE ${suite}`); process.exit(2); }
  if (mode === 'failure') failure(suite, process.env.SHARD || '1', process.env.RUN_URL || '');
  else if (mode === 'resolve') resolve(suite, process.env.RUN_URL || '');
  else { console.error('usage: e2e-report.mjs failure|resolve'); process.exit(2); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
