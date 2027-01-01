#!/usr/bin/env node
// Where does the Reveal Gate stand (plans/2026-11-13-reveal-gate.md, BACKLOG 3.49)? Prints the eight lines:
//   PASS     shown green by evidence read just now
//   FAIL     shown red
//   MANUAL   only a person can show it (an account, a device, a lawyer)
//   UNKNOWN  could not be read; never counted as green
// Exit 0 only when every line is PASS, so while the manual lines stand it exits 1.
// Reads GitHub through `gh api` (read only). Usage: node scripts/reveal-gate.mjs
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const REPO = 'lonerkd/MisfitsCavernB';
const NIGHTS_NEEDED = 7;
const DAY = 86_400_000;

// The smoke tier and the full tier are one workflow; only the jobs that ran tell them apart.
export const isFullRun = (jobs) => jobs.some((j) => j.name.startsWith('e2e-local') && j.conclusion !== 'skipped');

// Consecutive UTC days, ending today or yesterday, whose newest full run succeeded.
export function greenNights(runs, today) {
  const byDay = new Map();
  for (const r of [...runs].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const day = r.created_at.slice(0, 10);
    if (isFullRun(r.jobs) && !byDay.has(day)) byDay.set(day, r.conclusion);
  }
  let at = Date.parse(today);
  const key = () => new Date(at).toISOString().slice(0, 10);
  if (!byDay.has(key())) at -= DAY;
  let streak = 0;
  while (byDay.get(key()) === 'success') { streak += 1; at -= DAY; }
  return streak;
}

// Unchecked P0/P1 boxes in a nightly-review issue.
export const openSevereFindings = (body) => (body.match(/^- \[ \] \*\*P[01]\*\*/gm) || []).length;

const read = (v) => (v === null ? 'not read' : v);

// facts: { today, head, nightly, ci, deploy, drift, severe }; null means it could not be read.
export function judge({ today, head, nightly, ci, deploy, drift, severe }) {
  const streak = nightly === null ? null : greenNights(nightly, today);
  const red = (v) => v !== null && v !== 'success';
  const at = head ? head.slice(0, 8) : 'main';
  const line = (n, title, status, evidence) => ({ n, title, status, evidence });
  const manual = (n, title, evidence) => line(n, title, 'MANUAL', evidence);

  const tests = red(ci) || (streak !== null && streak < NIGHTS_NEEDED) ? 'FAIL'
    : streak === null || ci === null ? 'UNKNOWN' : 'PASS';
  const security = severe ? 'FAIL' : severe === null ? 'UNKNOWN' : 'MANUAL';
  const production = red(deploy) || red(drift) ? 'FAIL' : deploy === null || drift === null ? 'UNKNOWN' : 'MANUAL';

  return [
    line(1, 'Tests', tests, `full e2e green ${streak === null ? 'not read' : `${streak} of ${NIGHTS_NEEDED}`} nights; CI on ${at}: ${read(ci)}`),
    manual(2, 'Strangers', 'send yourself a sign-up, a confirmation and a reset on production, through your own SMTP sender'),
    line(3, 'Security', security, `open P0/P1 in nightly-review issues: ${read(severe)}; check the advisors by hand (leaked-password protection is deferred until release: needs Supabase Pro)`),
    line(4, 'Production', production, `Vercel on ${at}: ${read(deploy)}; schema drift check: ${read(drift)}; Supabase usage checked 2027-01-01: inside the free plan (47 MB DB, 26 MB storage)`),
    manual(5, 'Phone', 'one real iPhone pass, installed to the Home Screen'),
    manual(6, 'Embarrassments gone', 'throwaway QA accounts deleted 2027-01-01; the creators floor (lib/home/ticker.ts) and the 3.46 findings are done'),
    manual(7, 'Legal', 'lawyer review of /privacy and /terms'),
    manual(8, 'First drop', 'one finished creative piece made in the suite'),
  ];
}

export const exitCode = (lines) => (lines.every((l) => l.status === 'PASS') ? 0 : 1);

const gh = (path) => JSON.parse(execFileSync('gh', ['api', `repos/${REPO}/${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] }));

function attempt(what, fn) {
  try {
    return fn();
  } catch (e) {
    console.error(`could not read ${what}: ${String(e.stderr || e.message).trim().split('\n')[0]}`);
    return null;
  }
}

// The scheduled runs, newest first, with their jobs, only as far back as the streak can reach.
function nightlyRuns() {
  const out = [];
  const since = Date.now() - (NIGHTS_NEEDED + 2) * DAY;
  const { workflow_runs: runs } = gh('actions/workflows/e2e-scheduled.yml/runs?branch=main&event=schedule&status=completed&per_page=100');
  for (const r of runs) {
    if (Date.parse(r.created_at) < since) break;
    out.push({ created_at: r.created_at, conclusion: r.conclusion, jobs: gh(`actions/runs/${r.id}/jobs?per_page=30`).jobs });
  }
  return out;
}

function main() {
  const head = attempt('main', () => gh('commits/main').sha);
  const lines = judge({
    today: new Date().toISOString().slice(0, 10),
    head,
    nightly: attempt('the nightly runs', nightlyRuns),
    ci: attempt('CI', () => {
      const run = gh(`actions/workflows/ci.yml/runs?head_sha=${head}&per_page=1`).workflow_runs[0];
      return run?.conclusion ?? null;
    }),
    deploy: attempt('the Vercel status', () => gh(`commits/${head}/status`).statuses.find((s) => s.context === 'Vercel')?.state ?? null),
    drift: attempt('the drift check', () => gh('actions/workflows/production-drift.yml/runs?branch=main&status=completed&per_page=1').workflow_runs[0]?.conclusion ?? null),
    severe: attempt('the nightly review', () => gh('issues?labels=nightly-review&state=open&per_page=50').reduce((n, i) => n + openSevereFindings(i.body || ''), 0)),
  });
  for (const l of lines) console.log(`${l.status.padEnd(8)}${l.n}. ${l.title}: ${l.evidence}`);
  const proven = lines.filter((l) => l.status === 'PASS').length;
  console.log(`\n${proven} of ${lines.length} lines proven.`);
  return exitCode(lines);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
