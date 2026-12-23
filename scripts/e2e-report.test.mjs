import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SUITES, failingSpecs, shouldComment, signature } from './e2e-report.mjs';

describe('the smoke core list', () => {
  it('names only specs that exist, and stays short', () => {
    const specs = readFileSync(new URL('../e2e/smoke.txt', import.meta.url), 'utf8')
      .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    expect(specs.length).toBeGreaterThan(5);
    expect(specs.length).toBeLessThanOrEqual(20);
    for (const s of specs) expect(existsSync(new URL(`../e2e/${s}`, import.meta.url)), s).toBe(true);
  });
});

describe('e2e-report signatures and dedupe', () => {
  it('a signature names suite, shard and specs', () => {
    expect(signature('smoke', '1', ['a.spec.ts', 'b.spec.ts'])).toContain('suite=smoke shard=1 specs=a.spec.ts,b.spec.ts');
    expect(signature('full', '3', [])).toContain('specs=(see the run log)');
  });

  it('the same signature in a recent comment suppresses a repeat', () => {
    const sig = signature('full', '2', ['x.spec.ts']);
    expect(shouldComment([`- failed\n${sig}`], sig)).toBe(false);
    expect(shouldComment(['- something else failed'], sig)).toBe(true);
    expect(shouldComment([], sig)).toBe(true);
  });

  it('both suites have their own label and title', () => {
    expect(SUITES.smoke.label).toBe('smoke-red');
    expect(SUITES.full.label).toBe('e2e-red');
  });

  it('failingSpecs is empty when there is no results folder', () => {
    expect(failingSpecs('test-results-that-do-not-exist')).toEqual([]);
  });
});

describe('failingSpecs reads attempts, not folders', () => {
  const listed = (folders) => {
    const dir = mkdtempSync(join(tmpdir(), 'e2e-report-'));
    for (const f of folders) mkdirSync(join(dir, f));
    try { return failingSpecs(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
  };

  it('names what failed both attempts, not what passed on retry', () => {
    expect(listed(['flaky-chromium', 'hard-chromium', 'hard-chromium-retry1'])).toEqual(['hard-chromium']);
  });

  it('still names the folders when nothing has a retry', () => {
    expect(listed(['a-chromium'])).toEqual(['a-chromium']);
  });

  it('says how many it left out', () => {
    expect(listed(Array.from({ length: 23 }, (_, i) => `s${String(i).padStart(2, '0')}`)).at(-1)).toBe('+3 more');
  });
});
