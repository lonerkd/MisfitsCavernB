import { describe, it, expect, beforeAll, afterAll , vi } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// scripts/vercel-ignore.sh decides which pushes earn a Vercel deployment (the free plan allows 100 a day).
// Exit 0 = skip the deployment, 1 = build it. Each case makes a throwaway repo and a commit, then asks.
const SCRIPT = resolve('scripts/vercel-ignore.sh');
let dir;
// No GIT_* variable from the outside: a git hook (the pre-push that runs these tests) exports GIT_DIR and GIT_INDEX_FILE, and a
// `git commit` here would then land in the REAL repository instead of the throwaway one.
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', env: { ...cleanEnv(), GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
const write = (f, s = 'x') => { mkdirSync(join(dir, f, '..'), { recursive: true }); writeFileSync(join(dir, f), s + Math.random()); };
const commit = (...files) => { for (const f of files) write(f); git('add', '-A'); git('commit', '-qm', 'c'); return git('rev-parse', 'HEAD'); };
const head = () => git('rev-parse', 'HEAD');
/** Ask as Vercel would after a push: the previous deployment of this branch was `prev`. */
const askSince = (prev, env = {}) => ask({ VERCEL_GIT_PREVIOUS_SHA: prev, ...env });
const ask = (env = {}) => spawnSync('bash', [SCRIPT], { cwd: dir, env: { ...cleanEnv(), VERCEL_GIT_COMMIT_REF: 'claude/x', VERCEL_GIT_PREVIOUS_SHA: '', ...env } }).status;

beforeAll(() => { dir = mkdtempSync(join(tmpdir(), 'vi-')); git('init', '-q', '-b', 'main'); commit('app/page.tsx'); });
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// Each case builds a git repository with real git commands; on a busy machine that takes longer than the 5 s default.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

describe('vercel-ignore: a push builds only when it can change the app', () => {
  it('skips notes, docs and the agent files', () => {
    const prev = head();
    commit('README.md', '.cavern-intelligence/sessions/n.md', '.claude/settings.json');
    expect(askSince(prev)).toBe(0);
  });
  it('skips CI, hooks, tests and e2e', () => {
    const prev = head();
    commit('.github/workflows/x.yml', '.githooks/pre-push', 'e2e/a.spec.ts', 'lib/a.test.ts', 'components/b.test.tsx', 'scripts/x.test.mjs', 'tests/integration/y.test.ts');
    expect(askSince(prev)).toBe(0);
  });
  it('skips migrations, baselines and dev scripts', () => {
    const prev = head();
    commit('supabase/migrations/1.sql', 'supabase/schema.fingerprint', 'eslint-suppressions.json', 'scripts/theme-scan.mjs');
    expect(askSince(prev)).toBe(0);
  });
  it('builds when the app changes', () => {
    for (const f of ['app/page.tsx', 'components/a.tsx', 'lib/a.ts', 'public/sw.js', 'next.config.js', 'package.json', 'proxy.ts', 'app/globals.css']) {
      const prev = head();
      commit(f);
      expect(askSince(prev), f).toBe(1);
    }
  });
  it('builds when next.config.js requires a script (preview-env-guard counts, other scripts do not)', () => {
    const prev = head();
    commit('scripts/preview-env-guard.js');
    expect(askSince(prev)).toBe(1);
  });
  it('builds a production redeploy of the live commit (an environment variable changed), and a change to this rule', () => {
    commit('README.md');
    const live = head();
    expect(ask({ VERCEL_GIT_COMMIT_REF: 'main', VERCEL_GIT_PREVIOUS_SHA: live })).toBe(1);
    commit('scripts/vercel-ignore.sh');
    expect(askSince(live, { VERCEL_GIT_COMMIT_REF: 'main' })).toBe(1);
  });
  it('looks at everything since the last deployment, not only the tip commit', () => {
    const deployed = commit('docs.md');
    commit('components/changed.tsx');   // earlier commit changes the app...
    commit('.cavern-intelligence/note.md'); // ...the tip is a note: the old rule skipped this
    expect(ask({ VERCEL_GIT_PREVIOUS_SHA: deployed })).toBe(1);
  });
  it('skips when everything since the last deployment is irrelevant', () => {
    const deployed = commit('components/z.tsx');
    commit('e2e/q.spec.ts');
    commit('README.md');
    expect(ask({ VERCEL_GIT_PREVIOUS_SHA: deployed })).toBe(0);
  });
  it('judges main like a branch, since the last production deployment; with none known it builds', () => {
    const deployed = commit('components/p.tsx');
    commit('README.md', 'e2e/z.spec.ts');
    expect(ask({ VERCEL_GIT_COMMIT_REF: 'main', VERCEL_GIT_PREVIOUS_SHA: deployed })).toBe(0);   // a merge of notes and tests
    commit('lib/app-change.ts');
    expect(ask({ VERCEL_GIT_COMMIT_REF: 'main', VERCEL_GIT_PREVIOUS_SHA: deployed })).toBe(1);   // the app changed
    expect(ask({ VERCEL_GIT_COMMIT_REF: 'main' })).toBe(1);                                      // previous unknown: build
    expect(ask({ VERCEL_GIT_COMMIT_REF: 'main', VERCEL_GIT_PREVIOUS_SHA: 'deadbeef'.repeat(5) })).toBe(1);
  });
  it('never builds a dependency bot branch', () => {
    commit('package.json');
    expect(ask({ VERCEL_GIT_COMMIT_REF: 'dependabot/npm_and_yarn/x' })).toBe(0);
  });
  it('never builds a merge queue branch', () => {
    commit('components/queued.tsx');
    expect(ask({ VERCEL_GIT_COMMIT_REF: 'gh-readonly-queue/main/pr-1-abc' })).toBe(0);
  });
  it('builds when it cannot tell: an unknown previous commit and no origin/main (the case that hid #662 from its preview)', () => {
    commit('components/hidden-under-a-note.tsx');   // the app changes...
    commit('.cavern-intelligence/note.md');         // ...and the tip is a note: judging the tip alone would skip it
    expect(ask({ VERCEL_GIT_PREVIOUS_SHA: 'deadbeef'.repeat(5) })).toBe(1);
    expect(ask()).toBe(1);                          // no previous at all: the same
  });
  it('with main known, a branch is judged against its fork point, not its tip', () => {
    git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD'));
    commit('components/changed-after-the-fork.tsx');
    commit('README.md');                                                    // tip: a note
    expect(ask()).toBe(1);                                                  // the earlier commit changed the app
    const fork = git('rev-parse', 'HEAD');
    git('update-ref', 'refs/remotes/origin/main', fork);
    commit('e2e/only-tests.spec.ts');
    commit('README.md');
    expect(ask()).toBe(0);                                                  // nothing since the fork reaches the app
    git('update-ref', '-d', 'refs/remotes/origin/main');
  });
});

// Vercel's clone holds only the pushed branch: main, and after a rebase the previous deployment's commit, are fetched from
// the repository. Here the repository is a bare one on disk (`origin`), the clone a separate working copy. Each case starts
// its own branch from main's tip, so it can run alone.
describe('vercel-ignore: a branch is judged by what it adds to main, fetched from the repository', () => {
  let root, work, other;
  const run = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', env: { ...cleanEnv(), GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
  const save = (cwd, f, text) => { mkdirSync(join(cwd, f, '..'), { recursive: true }); writeFileSync(join(cwd, f), text); };
  const commitAll = (cwd) => { run(cwd, 'add', '-A'); run(cwd, 'commit', '-qm', 'c'); return run(cwd, 'rev-parse', 'HEAD'); };
  const put = (cwd, ...files) => { for (const f of files) save(cwd, f, f + Math.random()); return commitAll(cwd); };
  const askIn = (cwd, ref, prev) => spawnSync('bash', [SCRIPT], { cwd, env: { ...cleanEnv(), VERCEL_GIT_COMMIT_REF: ref, VERCEL_GIT_PREVIOUS_SHA: prev } }).status;
  /** A new branch in `work` from main's tip as origin has it now. */
  const branch = (name) => { run(work, 'fetch', '-q', 'origin', 'main'); run(work, 'checkout', '-q', '-B', name, 'origin/main'); };
  /** Main moves on in another clone: a commit on origin's main that `work` does not have yet. */
  const mainMoves = (edit) => {
    run(other, 'checkout', '-q', 'main'); run(other, 'pull', '-q', '--no-rebase', 'origin', 'main');
    edit(other); const c = commitAll(other); run(other, 'push', '-q', 'origin', 'HEAD:main'); return c;
  };
  const refresh = () => run(work, 'pull', '-q', '--no-rebase', '--no-edit', 'origin', 'main');
  const lines = (n, at = {}) => Array.from({ length: n }, (_, i) => at[i] ?? `line ${i}`).join('\n') + '\n';

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'vi-origin-'));
    run(root, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
    run(join(root, 'origin.git'), 'config', 'uploadpack.allowAnySHA1InWant', 'true');
    run(root, 'clone', '-q', join(root, 'origin.git'), 'other');
    other = join(root, 'other');
    save(other, 'components/shared.tsx', lines(30));
    put(other, 'app/page.tsx');
    run(other, 'push', '-q', 'origin', 'HEAD:main');
    run(root, 'clone', '-q', join(root, 'origin.git'), 'work');
    work = join(root, 'work');
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('skips a push that only merges main in, and builds the next change of its own', () => {
    branch('claude/merge');
    const deployed = put(work, 'components/mine.tsx');      // the branch's own change, deployed
    mainMoves((c) => save(c, 'lib/from-main.ts', 'x' + Math.random()));
    refresh();
    expect(askIn(work, 'claude/merge', deployed)).toBe(0);
    put(work, 'components/mine.tsx');                        // then the branch changes its own file again
    expect(askIn(work, 'claude/merge', deployed)).toBe(1);
  });
  it('builds a merge of main that changes a file the branch also changes, even with the branch lines untouched', () => {
    branch('claude/shared');
    save(work, 'components/shared.tsx', lines(30, { 2: 'the branch' }));
    const deployed = commitAll(work);
    mainMoves((c) => save(c, 'components/shared.tsx', lines(30, { 27: 'main' })));   // far from the branch's line: merges cleanly
    refresh();
    expect(askIn(work, 'claude/shared', deployed)).toBe(1);
  });
  it('builds a push that puts its own change back to main (a revert, a new file deleted)', () => {
    branch('claude/revert');
    const deployed = put(work, 'components/new-thing.tsx');
    run(work, 'rm', '-q', 'components/new-thing.tsx'); run(work, 'commit', '-qm', 'drop it');
    expect(askIn(work, 'claude/revert', deployed)).toBe(1);
  });
  it('fetches the previous deployment when a rebase left it out of the clone, and skips when only main moved', () => {
    // The deployed tip lives only in origin (the branch was force-pushed since): the clone has never seen it.
    run(other, 'checkout', '-q', 'main'); run(other, 'pull', '-q', '--no-rebase', 'origin', 'main');
    run(other, 'checkout', '-q', '-B', 'claude/z');
    const deployed = put(other, 'components/z.tsx');
    const content = readFileSync(join(other, 'components/z.tsx'), 'utf8');
    run(other, 'push', '-q', '-f', 'origin', 'HEAD:refs/heads/claude/z');
    mainMoves((c) => save(c, 'lib/other.ts', 'x' + Math.random()));   // main changes the app before the rebase
    // The pushed branch, rebuilt on main's new tip: the same change of its own, plus a note.
    branch('claude/z');
    save(work, 'components/z.tsx', content);
    put(work, 'NOTES.md');
    expect(spawnSync('git', ['cat-file', '-e', `${deployed}^{commit}`], { cwd: work, env: cleanEnv() }).status).not.toBe(0);
    expect(askIn(work, 'claude/z', deployed)).toBe(0);
    put(work, 'components/z.tsx');                           // a change of its own after that still builds
    expect(askIn(work, 'claude/z', deployed)).toBe(1);
  });
  it('builds when the repository cannot be reached and the previous deployment is missing', () => {
    branch('claude/offline');
    put(work, 'README.md');
    const url = run(work, 'remote', 'get-url', 'origin');
    run(work, 'remote', 'remove', 'origin');
    try {
      expect(askIn(work, 'claude/offline', 'deadbeef'.repeat(5))).toBe(1);
    } finally { run(work, 'remote', 'add', 'origin', url); }
  });
});
