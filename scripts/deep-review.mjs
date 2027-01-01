// Deep review: Copilot alone reads each day of a range in its own pass (by hand: workflow_dispatch deep=true on nightly-review.yml, with
// since/until), then synthesises the passes into one report issue labelled deep-review. Read-only on the repository: copilot gets the
// read tool and no write tool; the raw passes stay as a workflow artifact. Needs GH_TOKEN, GITHUB_TOKEN (for copilot), GITHUB_REPOSITORY
// and copilot on PATH. DEEP_MODEL selects the model (default claude-sonnet-5.5; auto lets Copilot pick).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cap, dayWindows } from './nightly-review-lib.mjs';

const REPO = process.env.GITHUB_REPOSITORY;
const MODEL = (process.env.DEEP_MODEL ?? '').trim() || 'claude-sonnet-5.5';
const DEFAULT_DAYS = 30;
const MAX_ISSUE = 62_000;
const fail = (why) => { console.error(`::error::${why}`); process.exit(1); };
const read = (path) => readFileSync(path, 'utf8');

/** An ISO instant from a date or datetime; date-only means UTC midnight (until is exclusive, so until=2027-01-01 covers all of December). */
function instant(value) {
  const v = String(value ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return `${v}T00:00:00.000Z`;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) fail(`The deep review cannot read the date "${v}". Use YYYY-MM-DD or an ISO datetime.`);
  return d.toISOString();
}

const until = (process.env.DEEP_UNTIL ?? '').trim() ? instant(process.env.DEEP_UNTIL) : new Date().toISOString();
const since = (process.env.DEEP_SINCE ?? '').trim()
  ? instant(process.env.DEEP_SINCE)
  : new Date(new Date(until).getTime() - DEFAULT_DAYS * 86_400_000).toISOString();
const windows = dayWindows(since, until);
if (!windows.length) fail(`The deep review window ${since} to ${until} is empty or reversed.`);
const tmp = mkdtempSync(join(tmpdir(), 'deep-review-'));

function gather(w, inputFile, outFile) {
  const env = {
    ...process.env,
    GH_TOKEN: process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN,
    GITHUB_REPOSITORY: REPO,
    NIGHTLY_SINCE: w.since,
    NIGHTLY_UNTIL: w.until,
    NIGHTLY_PREVIOUS: 'off',
    NIGHTLY_INPUT: inputFile,
    GITHUB_OUTPUT: outFile,
  };
  execFileSync(process.execPath, ['scripts/nightly-review-input.mjs'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10 * 60_000 });
}

function runCopilot(prompt) {
  const args = ['-p', prompt, '-s', '--no-ask-user', '--allow-tool=read', '--deny-tool=write', `--model=${MODEL}`];
  const r = spawnSync('copilot', args, {
    cwd: process.cwd(),
    env: { ...process.env, GITHUB_TOKEN: process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN, COPILOT_MODEL: MODEL },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 10 * 60_000,
  });
  if (r.error) return { ok: false, why: String(r.error.message ?? r.error) };
  const out = String(r.stdout ?? '').trim();
  if (r.status !== 0 || !out) {
    const err = String(r.stderr ?? '').trim().split('\n').slice(-3).join(' / ').slice(0, 300);
    return { ok: false, why: `exit ${r.status ?? 'signal'}: ${err || 'no output'}` };
  }
  return { ok: true, out };
}

console.log(`deep review: ${windows.length} day window(s), ${since} to ${until}, model ${MODEL}`);
const passes = [], skipped = [], failed = [];
for (const [i, w] of windows.entries()) {
  const day = w.since.slice(0, 10);
  const inputFile = `deep-input-${day}.md`;
  const outFile = join(tmp, `out-${day}.txt`);
  try {
    gather(w, inputFile, outFile);
  } catch (e) {
    const why = `gather failed: ${String(e.stderr || e.message || e).split('\n')[0].slice(0, 200)}`;
    failed.push({ day, why });
    console.log(`${day}: ${why}`);
    continue;
  }
  if (existsSync(outFile) && /^quiet=true$/m.test(read(outFile))) {
    skipped.push(day);
    console.log(`${day}: quiet, no pass`);
    continue;
  }
  const prompt = read('scripts/deep-review-prompt.md')
    .replaceAll('{{DAY}}', day).replaceAll('{{SINCE}}', w.since).replaceAll('{{UNTIL}}', w.until).replaceAll('{{INPUT}}', inputFile);
  console.log(`${day} (${i + 1}/${windows.length}): Copilot pass...`);
  const r = runCopilot(prompt);
  if (!r.ok) {
    failed.push({ day, why: r.why });
    console.log(`${day}: failed: ${r.why}`);
    continue;
  }
  const text = r.out.startsWith('## ') ? r.out : `## ${day}\n\n${r.out}`;
  writeFileSync(`deep-review-pass-${day}.md`, `${text}\n`);
  passes.push({ day, text });
  const findings = text.split('\n').filter((l) => /^\s*- \[ \]/.test(l)).length;
  console.log(`${day}: ${findings} finding(s), ${text.length} chars`);
}

if (!passes.length) {
  fail(`No Copilot pass succeeded: ${passes.length} passed, ${skipped.length} quiet, ${failed.length} failed. ${failed.slice(0, 5).map((f) => `${f.day}: ${f.why}`).join('; ')}`);
}

const counts = `${windows.length} day window(s): ${passes.length} with changes, ${skipped.length} quiet, ${failed.length} failed`;
const detail = passes.map((p) => p.text.trim()).join('\n\n---\n\n');
console.log(`synthesis pass over ${detail.length} chars...`);
const synthPrompt = read('scripts/deep-review-synthesis-prompt.md')
  .replaceAll('{{SINCE}}', since.slice(0, 10)).replaceAll('{{UNTIL}}', until.slice(0, 10)).replaceAll('{{COUNTS}}', counts)
  + `\n\n---\n\nThe per-day passes:\n\n${cap(detail, 400_000)}`;
const synth = runCopilot(synthPrompt);
console.log(synth.ok ? `synthesis: ${synth.out.length} chars` : `synthesis failed (${synth.why}); posting the raw passes`);
const title = `Deep review ${since.slice(0, 10)} to ${until.slice(0, 10)}`;
const synthesis = synth.ok ? synth.out : `# ${title}\n\n_The synthesis pass failed (${synth.why}); the per-day passes below are the raw review._`;
const failedNote = failed.length ? `\n\n## Passes that failed\n${failed.map((f) => `- ${f.day}: ${f.why}`).join('\n')}` : '';
const report = cap(`${synthesis.trim()}\n\n---\n\n# Per-day passes\n\n${detail}${failedNote}\n`, MAX_ISSUE);
writeFileSync('deep-review.md', report);

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
try { gh('label', 'create', 'deep-review', '--repo', REPO, '--color', '0e8a16', '--description', 'A deep Copilot review of a range of days'); } catch { /* it exists */ }
const url = gh('issue', 'create', '--repo', REPO, '--title', title, '--label', 'deep-review', '--body-file', 'deep-review.md').trim();
console.log(`posted ${url}: ${counts}; body ${report.length} chars`);
