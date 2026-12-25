import { describe, expect, it, vi } from 'vitest';
import { unrunClaims } from './pr-gate.mjs';

const withoutGitVars = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

describe('unrunClaims (check 10: a PR that says it is not ready is not ready)', () => {
  it('catches the plain admissions', () => {
    expect(unrunClaims('Verified: typecheck. The e2e specs were not run here.')).toHaveLength(1);
    expect(unrunClaims('Not looked at in a browser.')).toHaveLength(1);
    expect(unrunClaims('This was never tested.')).toHaveLength(1);
  });

  it('catches the house phrasing naming something a session could have done', () => {
    // The Dec 5–9 audit: these exact shapes merged risk/high UI unlooked-at.
    expect(unrunClaims('Not verified: a look in a browser and the added e2e/admin-formats.spec.ts edit step.')).toHaveLength(1);
    expect(unrunClaims('Not verified: looked at in a browser or on a device.')).toHaveLength(1);
    expect(unrunClaims('Not verified: the e2e specs themselves; the first nightly run shows it.')).toHaveLength(1);
    expect(unrunClaims('No screenshot taken.')).toHaveLength(1);
  });

  it('a line that merely mentions staging is not exempt', () => {
    expect(unrunClaims('The new specs typecheck but were not run here; staging has the old build.')).toHaveLength(1);
  });

  it('allows the honest residual gap only a device, a person or staging can check', () => {
    expect(unrunClaims('Not verified: a real nine-person room.')).toEqual([]);
    expect(unrunClaims('Not verified: on a real iPhone.')).toEqual([]);
    expect(unrunClaims('Not verified: the staging apply, which the owner runs after merge.')).toEqual([]);
    expect(unrunClaims('Not run against staging yet; the migration applies after merge.')).toEqual([]);
    expect(unrunClaims('Verified: unit tests, the persona suite in CI, and a browser pass at 393px.')).toEqual([]);
  });

  it('ignores quoted text in fenced blocks', () => {
    expect(unrunClaims('Example of what fails:\n```\nNot verified: a look in a browser\n```')).toEqual([]);
  });
});

import { evaluate } from './pr-gate.mjs';

describe('check 11: a surface change moves its e2e spec with it', () => {
  const lines = (n) => Array.from({ length: n }, (_, i) => `const x${i} = ${i};`);
  const ctx = (files, body = 'Verified: unit tests and a browser pass over the changed surface.') => ({
    title: 'feat(studio): a surface change', body, files,
    tracked: () => null, grep: () => true, definerDoc: '', definedTokens: new Set(),
  });
  const check = (c) => evaluate(c).find((r) => r.id === 'e2e-with-surface');

  it('fails a 60+ line surface change with no e2e spec touched', () => {
    const c = ctx([{ path: 'components/studio/Thing.tsx', status: 'M', added: lines(80) }]);
    expect(check(c).ok).toBe(false);
  });

  it('passes when an e2e spec moves with it', () => {
    const c = ctx([
      { path: 'components/studio/Thing.tsx', status: 'M', added: lines(80) },
      { path: 'e2e/studio-journey.spec.ts', status: 'M', added: ["await expect(page.getByLabel('Thing')).toBeVisible();"] },
    ]);
    expect(check(c).ok).toBe(true);
  });

  it('passes with an explicit waiver, and for small surface changes', () => {
    const waived = ctx(
      [{ path: 'app/page.tsx', status: 'M', added: lines(80) }],
      'Verified: unit tests.\nNo e2e update needed: copy-only change, no control or label moved.',
    );
    expect(check(waived).ok).toBe(true);
    const small = ctx([{ path: 'app/page.tsx', status: 'M', added: lines(10) }]);
    expect(check(small).ok).toBe(true);
  });

  it('counts a new local-stack spec: the stackEnabled opt-in is not a skipped test', () => {
    const c = ctx([
      { path: 'components/studio/Thing.tsx', status: 'M', added: lines(80) },
      { path: 'e2e/studio-journey.spec.ts', status: 'A', added: [
        'test.skip(!stackEnabled, stackSkipReason);',
        "await expect(page.getByLabel('Thing')).toBeVisible();",
      ] },
    ]);
    expect(check(c).ok).toBe(true);
  });

  it('does not count a spec change that only skips', () => {
    const c = ctx([
      { path: 'components/studio/Thing.tsx', status: 'M', added: lines(80) },
      { path: 'e2e/studio-journey.spec.ts', status: 'M', added: ["test.skip('thing', async () => {});"] },
    ]);
    expect(check(c).ok).toBe(false);
  });
});

describe('check 1: a merged migration is never edited, except to undo a duplicate version', () => {
  const base = (files, duplicateRenames) => ({
    title: 'fix(db): a rename', body: 'Verified: a fresh database applies both.', files, duplicateRenames,
    tracked: () => null, grep: () => true, definerDoc: '', definedTokens: new Set(),
  });
  const rule = (c) => evaluate(c).find((r) => r.id === 'migrations-append-only');
  const old = 'supabase/migrations/20261220110000_b.sql';
  const moved = 'supabase/migrations/20261220120000_b.sql';
  const rename = [{ path: moved, status: 'R', added: [] }, { path: old, status: 'D', added: [] }];

  it('fails a rename of a merged migration with nothing shared', () => {
    expect(rule(base(rename)).ok).toBe(false);
  });
  it('passes a rename whose paths git found to be a duplicate-version rename', () => {
    expect(rule(base(rename, new Set([old, moved]))).ok).toBe(true);
  });
  it('still fails an edit to another merged migration in the same change', () => {
    const files = [...rename, { path: 'supabase/migrations/20261220100000_a.sql', status: 'M', added: ['x'] }];
    expect(rule(base(files, new Set([old, moved]))).ok).toBe(false);
  });
});

describe('contextFromGit: which renames are duplicate-version renames', () => {
  const scenario = async () => {
    // Both the commits below and contextFromGit would follow an inherited GIT_DIR into the real repository.
    const inherited = Object.entries(process.env).filter(([k]) => k.startsWith('GIT_'));
    for (const [k] of inherited) delete process.env[k];
    const { execFileSync } = await import('node:child_process');
    const { mkdtempSync, mkdirSync, writeFileSync, renameSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { contextFromGit } = await import('./pr-gate.mjs');
    const dir = mkdtempSync(join(tmpdir(), 'gate-'));
    const g = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
    const here = process.cwd();
    g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
    mkdirSync(join(dir, 'supabase/migrations'), { recursive: true });
    const m = (n) => join(dir, 'supabase/migrations', n);
    for (const n of ['20261220110000_a.sql', '20261220110000_b.sql', '20261220100000_c.sql']) writeFileSync(m(n), `-- ${n}\nselect 1;\n`);
    g('add', '-A'); g('commit', '-qm', 'base'); const baseSha = g('rev-parse', 'HEAD').trim();
    renameSync(m('20261220110000_b.sql'), m('20261220120000_b.sql'));
    renameSync(m('20261220100000_c.sql'), m('20261220130000_c.sql'));
    g('add', '-A'); g('commit', '-qm', 'head'); const headSha = g('rev-parse', 'HEAD').trim();
    process.chdir(dir);
    try {
      const ctx = contextFromGit(baseSha, headSha, 't', 'b');
      expect([...ctx.duplicateRenames].sort()).toEqual([
        'supabase/migrations/20261220110000_b.sql', 'supabase/migrations/20261220120000_b.sql']);
    } finally { process.chdir(here); Object.assign(process.env, Object.fromEntries(inherited)); }
  };

  it('exempts a pure rename of one of two files sharing a version, and nothing else', scenario);

  // A push from a linked worktree runs these tests with GIT_DIR naming the real repository.
  it('leaves the repository a git hook points at alone', async () => {
    const { execFileSync } = await import('node:child_process');
    const { mkdtempSync, readFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const decoy = mkdtempSync(join(tmpdir(), 'decoy-'));
    execFileSync('git', ['init', '-q', '--bare', decoy], { env: withoutGitVars() });
    const before = readFileSync(join(decoy, 'config'), 'utf8');
    vi.stubEnv('GIT_DIR', decoy);
    try {
      await scenario();
      expect(process.env.GIT_DIR).toBe(decoy);
    } finally { vi.unstubAllEnvs(); }
    expect(readFileSync(join(decoy, 'config'), 'utf8')).toBe(before);
    expect(execFileSync('git', ['--git-dir', decoy, 'rev-list', '--all'], { encoding: 'utf8', env: withoutGitVars() })).toBe('');
  });
});
