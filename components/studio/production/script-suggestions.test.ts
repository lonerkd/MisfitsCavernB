import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Pins for the D-1 surface split: the ScriptSuggestions offers live in
// their own module, load on demand from the breakdown view (the Studio
// page sits at its bundle cap), and compute through the dispersal
// engine loaded dynamically — never through the lib/breakdown barrel.
const suggestions = readFileSync(new URL('./ScriptSuggestions.tsx', import.meta.url), 'utf8');
const view = readFileSync(new URL('./BreakdownView.tsx', import.meta.url), 'utf8');
const barrel = readFileSync(new URL('../../../lib/breakdown/index.ts', import.meta.url), 'utf8');

describe('ScriptSuggestions split', () => {
  it('is its own exported component', () => {
    expect(suggestions).toContain('export function ScriptSuggestions');
  });

  it('loads the dispersal engine on demand', () => {
    expect(suggestions).toContain("import('@/lib/breakdown/disperse')");
  });

  it('the breakdown view lazy-loads the component', () => {
    expect(view).toContain("import('./ScriptSuggestions')");
    expect(view).not.toContain('function ScriptSuggestions');
  });

  it('the barrel does not re-export the dispersal engine', () => {
    expect(barrel).not.toContain("export * from './disperse'");
  });
});
