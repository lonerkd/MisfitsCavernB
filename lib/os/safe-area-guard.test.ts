import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// The notch and home-indicator insets are read once, in app/globals.css (`--mc-safe-*`, 0 on a desk). Everything else
// uses the variable, so one place decides the fallback.
const ROOTS = ['app', 'components', 'lib'];
const SKIP = new Set(['node_modules', '.next']);

function walk(dir: string, out: string[]) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(css|tsx?)$/.test(name) && !name.endsWith('.test.ts') && !name.endsWith('.test.tsx')) out.push(p);
  }
}

describe('safe-area insets', () => {
  it('are read through --mc-safe-* everywhere but globals.css', () => {
    const files: string[] = [];
    for (const r of ROOTS) walk(r, files);
    const offenders = files.filter((f) => f !== join('app', 'globals.css') && readFileSync(f, 'utf8').includes('env(safe-area-inset'));
    expect(offenders).toEqual([]);
  });
});
