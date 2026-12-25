import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// design-language.md copy rule 2: no em dashes in what a person reads. Comments are not UI copy, so they are dropped first.
describe('Guide card copy', () => {
  it.each(['profile', 'steps', 'workflows'])('the guide data in lib/guides/%s.ts has none either', (name) => {
    expect(readFileSync(`lib/guides/${name}.ts`, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '$1')).not.toContain('—');
  });

  it.each(['GuidePanel', 'NextCard', 'GuideSetup'])('%s has no em dash outside comments', (name) => {
    const code = readFileSync(`components/guides/${name}.tsx`, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '$1');
    expect(code).not.toContain('—');
  });
});
