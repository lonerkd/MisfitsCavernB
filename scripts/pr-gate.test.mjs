import { describe, expect, it } from 'vitest';
import { unrunClaims } from './pr-gate.mjs';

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
