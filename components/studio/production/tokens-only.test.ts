import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The call sheet, on-set, readiness and breakdown styles took their colours
// from theme tokens in design batch 1 (a literal reads on one theme only).
// This pins them: a literal hex or numeric rgb()/rgba() fails here.
const LITERAL = /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/;

describe('production styles use tokens, not literal colours', () => {
  for (const file of ['callsheet', 'onset', 'readiness', 'breakdownView']) {
    it(`${file}.module.css`, () => {
      const css = readFileSync(join(__dirname, `${file}.module.css`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      const hits = css.split('\n').filter((l) => LITERAL.test(l));
      expect(hits).toEqual([]);
    });
  }
});
