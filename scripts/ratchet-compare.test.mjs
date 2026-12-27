// The census ratchets are judged against the merge base, in a real throwaway repository.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { judge, risen } from './ratchet-compare.mjs';

const SCRIPT_CWD = process.cwd();
let repo;
const g = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim();
const put = (p, text) => { mkdirSync(dirname(join(repo, p)), { recursive: true }); writeFileSync(join(repo, p), text); };
const buttons = (n) => `export const A = () => <div>${'<button />'.repeat(n)}</div>;\n`;
const commit = (m) => { g('add', '-A'); g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', m); return g('rev-parse', 'HEAD'); };

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), 'ratchet-test-'));
  g('init', '-q', '-b', 'main');
  put('components/a.tsx', buttons(3));
  put('components/b.tsx', buttons(1));
  put('lib/x.ts', 'export const x = 1;\n');
  put('app/page.tsx', 'export default function P() { return null; }\n');
  // A committed ceiling far above the real count: room a PR could grow back into.
  put('scripts/primitive-adoption-baseline.json', JSON.stringify({ 'components/a.tsx': { button: 9 } }));
  commit('base');
});
afterAll(() => { process.chdir(SCRIPT_CWD); rmSync(repo, { recursive: true, force: true }); });

const onBranch = (name, from, edit) => { g('checkout', '-q', '-b', name, from); edit(); return commit(name); };

describe('the census ratchets against the merge base', () => {
  it('fails a raised count', () => {
    const base = g('rev-parse', 'main');
    const head = onBranch('raise', base, () => put('components/a.tsx', buttons(4)));
    const r = judge(base, head, repo);
    expect(r.ok).toBe(false);
    expect(r.lines.join(' ')).toContain('components/a.tsx › <button> (3 → 4)');
    expect(r.lines.join(' ')).toContain('rawButton');
  });

  it('passes a lowered count without touching the generated files', () => {
    const base = g('rev-parse', 'main');
    const head = onBranch('lower', base, () => put('components/a.tsx', buttons(2)));
    expect(g('diff', '--name-only', base, head)).toBe('components/a.tsx');
    expect(judge(base, head, repo).ok).toBe(true);
  });

  it('still fails a raise that stays under the committed ceiling (the slack)', () => {
    // The committed baseline allows 9 buttons in a.tsx; the branch point has 3. Going to 5 is inside the file and still a rise.
    const base = g('rev-parse', 'main');
    const head = onBranch('slack', base, () => put('components/a.tsx', buttons(5)));
    expect(judge(base, head, repo).ok).toBe(false);
  });

  it('does not blame a branch for what main changed after it left', () => {
    const fork = g('rev-parse', 'main');
    // main lowers a.tsx after the branch left; the branch changes something unrelated.
    g('checkout', '-q', 'main'); put('components/a.tsx', buttons(1)); const mainTip = commit('main lowers');
    const head = onBranch('behind', fork, () => put('lib/x.ts', 'export const x = 2;\n'));
    expect(judge(mainTip, head, repo).ok).toBe(true);
  });

  it('risen names only what rose, per key and per file', () => {
    const base = { design: { rawButton: 5, rawInput: 2 }, adoption: { 'a.tsx': { button: 2 } } };
    const head = { design: { rawButton: 4, rawInput: 3 }, adoption: { 'a.tsx': { button: 1 }, 'b.tsx': { input: 1 } } };
    expect(risen(base, head)).toEqual({ design: ['rawInput (2 → 3)'], rawControls: ['b.tsx › <input> (0 → 1)'] });
  });
});
