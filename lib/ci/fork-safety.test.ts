import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// What keeps a pull request from a fork harmless. The repository is public, so
// these hold whatever the account's approval settings say.
const DIR = join(process.cwd(), '.github/workflows');
const workflows = readdirSync(DIR)
  .filter((f) => /\.ya?ml$/.test(f))
  .map((name) => ({
    name,
    // Comments out, so prose about `secrets.*` or `pull_request_target` is not read as code.
    text: readFileSync(join(DIR, name), 'utf8').replace(/(^|\s)#.*$/gm, ''),
  }));
const on = (event: string) => workflows.filter((w) => new RegExp(`^  ${event}:`, 'm').test(w.text));

describe('fork pull requests', () => {
  it('finds the workflows it is judging', () => {
    expect(on('pull_request').length).toBeGreaterThan(0);
    expect(on('pull_request_target')).toEqual([]); // dropped 2026-12-28: blocked by default on public repositories
    expect(on('workflow_run')).toEqual([]);
  });

  it('gives a pull_request workflow no secret', () => {
    for (const w of on('pull_request')) expect(w.text, w.name).not.toMatch(/\bsecrets\b/);
  });

  it('never checks out the pull request in pull_request_target', () => {
    for (const w of on('pull_request_target')) {
      expect(w.text, w.name).not.toMatch(/pull_request\.head|head_ref|refs\/pull\//);
      expect(w.text, w.name).not.toMatch(/\bsecrets\b/);
    }
  });

  it('runs only on GitHub-hosted runners', () => {
    for (const w of workflows) {
      for (const [, runner] of w.text.matchAll(/runs-on:\s*(.+)/g)) {
        expect(runner.trim(), w.name).toBe('ubuntu-latest');
      }
    }
  });
});
