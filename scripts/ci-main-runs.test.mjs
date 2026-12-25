// `main`'s own CI run is where a clash between two pull requests shows. A newer push used to cancel it, so during a
// run of merges most commits on `main` never got a verdict.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('CI concurrency', () => {
  const block = readFileSync('.github/workflows/ci.yml', 'utf8').match(/^concurrency:\n(?: {2}.*\n)+/m)?.[0] ?? '';

  it('gives every push to main a group of its own, so none cancels another', () => {
    expect(block).toContain('group: ci-${{ github.event.pull_request.number || github.sha }}');
    expect(block).not.toContain('github.ref');
  });

  it('still replaces the run of an older push to the same pull request', () => {
    expect(block).toContain('cancel-in-progress: true');
  });
});
