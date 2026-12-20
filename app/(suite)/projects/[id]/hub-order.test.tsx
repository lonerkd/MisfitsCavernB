import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// The hub leads with what needs the viewer (the brain's cavern and its "Next up"), as Home does, and tracks below it.
// (This file was named .test.ts, which the runner never picked up; it runs now.) It sat under three tall panels, so the answer to "what do I do now?" was a screen and a half down.
const page = readFileSync(join(process.cwd(), 'app/(suite)/projects/[id]/page.tsx'), 'utf8');

describe('the project hub order', () => {
  it('puts the cavern first, then the one next press, the phase, and the Path (the Brief and the Guide as one panel)', () => {
    const at = (needle: string) => page.indexOf(needle);
    expect(at('<ProjectCavern')).toBeGreaterThan(-1);
    // Desktop: the cavern, then the one Next press; a phone puts the Next press first (3.83), so it is not buried under seven cards.
    expect(at('{!phone.phone && nextPressSlot}')).toBeGreaterThan(at('<ProjectCavern'));
    expect(at('{phone.phone && nextPressSlot}')).toBeLessThan(at('<ProjectCavern'));
    expect(at('{!phone.phone && nextPressSlot}')).toBeLessThan(at('<PhasePanel'));
    // The cavern does not repeat the Next press's "Also open" line.
    expect(page).toContain('hideAlsoOpen={nextPressShown}');
    expect(at('<PhasePanel')).toBeLessThan(at('<PathPanel'));
    // One panel, not three: the brief, the guide and the Next card are drawn by the Path, never beside it (BACKLOG 3.57).
    for (const gone of ['<BriefPanel', '<GuidePanel', '<NextCard']) expect(page).not.toContain(gone);
  });

  it('holds the cavern place while the brain reads, so the panels do not jump down when it lands', () => {
    // The composed cavern shape (rooms grid), held for the anti-flash
    // minimum — not the lone 296/560 slab it replaced (Dec 12).
    expect(page).toContain('useLoadingHold(brain.loading && !brain.rooms)');
    expect(page).toContain('brainWaiting && <CavernSkeleton phone={phone.phone} />');
    expect(page).not.toContain('560 : 296');
  });
});
