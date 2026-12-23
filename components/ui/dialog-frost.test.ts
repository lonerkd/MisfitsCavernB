import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

describe('frosted mode and dialogs (BACKLOG 3.48)', () => {
  it('leaves a dialog painted inline solid', () => {
    const rules = read('app/globals.css').split('\n').filter((l) => /^\s*\[data-frosted\] \[style\*="background: var\(--bg-[23]\)"\]/.test(l));
    expect(rules).toHaveLength(2);
    for (const rule of rules) expect(rule).toContain(':not([role="dialog"], [role="dialog"] *, [style*="var(--scrim"] *)');
  });

  it('the theme scan reads the colours color-mix() computes to', () => {
    expect(read('scripts/theme-scan.mjs')).toContain('color\\(srgb');
  });
});
