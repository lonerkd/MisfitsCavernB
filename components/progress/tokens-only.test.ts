import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The phase panel's styles took their colours from theme tokens in design
// batch 2 (the phase accent is the suite accent, its ink the on-accent ink).
// A literal hex or numeric rgb()/rgba() written back in fails here.
describe('progress styles use tokens, not literal colours', () => {
  it('progress.module.css', () => {
    const css = readFileSync(join(__dirname, 'progress.module.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const hits = css.split('\n').filter((l) => /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/.test(l));
    expect(hits).toEqual([]);
  });
});
