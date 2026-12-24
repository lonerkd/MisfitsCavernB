// The route inventory is derived from the whole tree (its totals included). Committed, two pull requests that were
// each right merged without a conflict into a wrong file and turned main red. So it is generated, never committed.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const OUT = '.cavern-intelligence/bible/inventory.md';
const read = (p) => readFileSync(p, 'utf8');

describe('the generated route inventory', () => {
  it('is not tracked, and is ignored', () => {
    expect(execFileSync('git', ['ls-files', OUT], { encoding: 'utf8' }).trim()).toBe('');
    expect(read('.gitignore').split('\n')).toContain(OUT);
  });

  it('is not diffed by CI or the pre-push hook, which still run the generator in CI', () => {
    for (const f of ['.github/workflows/ci.yml', '.githooks/pre-push']) expect(read(f)).not.toMatch(/git diff.*inventory\.md/);
    expect(read('.github/workflows/ci.yml')).toContain('- run: npm run bible');
  });
});
