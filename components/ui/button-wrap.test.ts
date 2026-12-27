import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A long label wraps inside its button instead of running past the edge (found by /dev/primitives at 390 px).
describe('Button long labels', () => {
  it('wraps and stays inside its container', () => {
    const css = readFileSync('components/ui/primitives.module.css', 'utf8');
    const btn = css.slice(css.indexOf('.btn {'), css.indexOf('}', css.indexOf('.btn {')));
    expect(btn).toContain('white-space: normal');
    expect(btn).toContain('max-width: 100%');
  });
});
