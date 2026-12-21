import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// The island switches, workflows control (owner, Dec 11 2026, superseding
// the Dec 3 contextual-expansion deck): a stage publishes ambient fields and
// brain next-up jumps only; direct controls live in their workflow, and only
// a hovered zone may carry contextual controls. These pins hold that wiring
// so a future tidy-up cannot quietly re-preset the deck. The behaviour itself
// is pinned in BrainIslandControls.test.tsx, HubIslandControls.test.tsx and
// the coverage ratchet; this file pins the wiring.
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const studio = read('app/(suite)/studio/page.tsx');
const brain = read('components/studio/BrainIslandControls.tsx');
const hub = read('app/(suite)/projects/[id]/page.tsx');

describe('the island offers what the context can act on', () => {
  it('Studio has no standing Share action — share is claimed by a context that holds something shareable', () => {
    expect(studio).not.toContain("id: 'open-share'");
    expect(studio).not.toContain("label: 'Share tab'");
  });

  it('Studio publishes brain jumps and no direct controls', () => {
    expect(studio).toContain('jumps: brain.flatMap');
    // The one second pill button is a reason, not a control: it says why the need is offered (owner default A, 2026-12-21).
    expect(studio).toContain("label: 'Why this?'");
    // Add-a-note, tab-cycling and brain Dismiss chips left the island
    // (owner, Dec 11 2026: the island switches places — the Map, Caps+W —
    // workflows control; the note lives on the Overview notes panel).
    expect(studio).not.toContain("id: 'note'");
    expect(studio).not.toContain("id: 'next-tab'");
    expect(studio).not.toContain('Dismiss:');
  });

  it('Studio’s brain gate offers only what Studio can open', () => {
    expect(brain).toContain("place.kind === 'studio' && shownTabs.has(place.tab)");
  });

  it('the hub publishes the brain’s next-ups on the island', () => {
    expect(hub).toContain('<HubIslandControls');
  });
});
