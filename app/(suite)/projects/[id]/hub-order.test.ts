import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// The hub leads with what needs the viewer (the brain's cavern and its "Next up"), as Home does, and tracks below it.
// It sat under three tall panels, so the answer to "what do I do now?" was a screen and a half down.
const page = readFileSync(join(process.cwd(), 'app/(suite)/projects/[id]/page.tsx'), 'utf8');

describe('the project hub order', () => {
  it('puts the cavern before the phase, brief and guide panels', () => {
    const at = (needle: string) => page.indexOf(needle);
    expect(at('<ProjectCavern')).toBeGreaterThan(-1);
    expect(at('<ProjectCavern')).toBeLessThan(at('<PhasePanel'));
    expect(at('<PhasePanel')).toBeLessThan(at('<BriefPanel'));
    expect(at('<BriefPanel')).toBeLessThan(at('<GuidePanel'));
  });

  it('holds the cavern\'s place while the brain reads, so the panels do not jump down when it lands', () => {
    expect(page).toMatch(/brain\.loading && !brain\.rooms && <div className="skeleton"/);
  });
});
