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
