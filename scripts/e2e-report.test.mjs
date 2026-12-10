import { existsSync, readFileSync } from 'node:fs';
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
