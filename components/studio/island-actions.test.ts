import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// The island is a contextual expansion, not a preset few (owner, Dec 3 2026:
// "needs to be more like a contextual expansion much like the caps lock where
// its dependant on context, not a preset few"). What each surface publishes
// is what that surface's context can act on — these pins hold the three
// moves that made it true, so a future tidy-up cannot quietly re-preset
// the deck. The behaviour itself is pinned in BrainIslandControls.test.tsx
// and HubIslandControls.test.tsx; this file pins the wiring.
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const studio = read('app/(suite)/studio/page.tsx');
const brain = read('components/studio/BrainIslandControls.tsx');
const hub = read('app/(suite)/projects/[id]/page.tsx');

describe('the island offers what the context can act on', () => {
  it('Studio has no standing Share action — share is claimed by a context that holds something shareable', () => {
    expect(studio).not.toContain("id: 'open-share'");
    expect(studio).not.toContain("label: 'Share tab'");
  });

  it('Studio keeps the actions that belong to standing in Studio', () => {
    expect(studio).toContain("id: 'note'");
    // Tab-cycling and brain Dismiss chips left the island (owner, Dec 11
    // 2026: the island switches places — the Map, Caps+W — workflows control).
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
