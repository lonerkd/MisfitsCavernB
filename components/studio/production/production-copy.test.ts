import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// 3.89 copy audit, batch 2 (Studio production tools): an error says what to do next, and prose uses no em dash
// (design-language.md, copy rules). Pins the strings that used to stop at "Could not …" or lean on a dash.
const read = (f: string) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
const prose = (src: string) => src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l) && !l.includes('console.')).join('\n'); // what a person reads, not logs
const FILES = ['BreakdownView.tsx', 'CastBreakdownView.tsx', 'ContinuityView.tsx', 'EditorPackagePanel.tsx', 'ChangeImpactPanel.tsx'];

describe('Studio production tools: errors say what to do next', () => {
  it('no toast or message in these tools stops at "Could not …" with nothing after it', () => {
    for (const f of FILES) {
      const bare = prose(read(f)).match(/'Could not [^'.]*\.?'/g) ?? [];
      expect(bare, f).toEqual([]);
    }
  });
  it('the breakdown, continuity, package and impact errors name the next step', () => {
    expect(read('BreakdownView.tsx')).toContain('The report is still loading. Try again in a moment.');
    expect(read('BreakdownView.tsx')).toContain('Could not open the print dialog. Try again, or print from your browser’s menu.');
    expect(read('ContinuityView.tsx')).toContain('Check your connection, then try again.');
    expect(read('ContinuityView.tsx')).toContain('void states.reload(); void characters.reload();');
    expect(read('EditorPackagePanel.tsx')).toContain('Could not send the package. Try again.');
    expect(read('ChangeImpactPanel.tsx')).toContain('Could not work out who this touches. Try again.');
  });
  it('prose in these tools uses no em dash (an empty value shown as a dash is not prose)', () => {
    for (const f of FILES) {
      const lines = prose(read(f)).split('\n').filter((l) => l.includes('—') && !/['"`>]—['"`<]/.test(l));
      expect(lines, f).toEqual([]);
    }
  });
});
