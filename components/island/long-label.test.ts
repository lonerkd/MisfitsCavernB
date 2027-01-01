import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A page can hand the island a long label ("Lock down HOUSE 0, HOUSE 1, HOUSE 2 +2 — 60 scenes blocked"); at phone width it used
// to run past the screen edge. Chips and toggles shorten the text inside the island's width and keep the full text as the title.
const css = readFileSync(new URL('./island.module.css', import.meta.url), 'utf8');
const bar = readFileSync(new URL('../shell/EcosystemTaskbar.tsx', import.meta.url), 'utf8');

describe('a long chip label', () => {
  it('is cut with an ellipsis inside the island, not run off the screen', () => {
    expect(css).toMatch(/\.toggle, \.chip \{ max-width: 100%; min-width: 0; \}/);
    expect(css).toMatch(/\.chipLabel \{[^}]*text-overflow: ellipsis/);
  });
  it('keeps the whole label as the control\u2019s title', () => {
    expect((bar.match(/title=\{c\.label\}/g) ?? []).length).toBe(3);
  });
});
