// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import type { BrainControl } from '@/lib/brain';
import type { StudioTab } from '@/lib/os/progress';

// One scene, blocked because MARA is in it and nobody is cast. The studio
// data and the viewer's capabilities are the two knobs the tests turn.
const t = vi.hoisted(() => ({
  caps: new Set<string>(),
  scenes: [] as Array<Record<string, unknown>>,
}));

const scene = { id: 's1', status: null, shoot_day: 1, location: null, location_id: null, ordinal: 0 };

vi.mock('./StudioContext', () => ({
  useStudio: () => ({
    project: { id: 'p1' },
    scenes: { rows: t.scenes },
    shots: { rows: [] },
    mediaByScene: new Map(),
    castOf: () => ['MARA'],
    doubtfulSceneOrdinals: new Set<number>(),
    isOwner: false,
  }),
}));
vi.mock('@/lib/breakdown', () => ({ useBreakdown: () => ({ tags: { rows: [] }, elementById: new Map() }) }));
vi.mock('@/lib/studio', () => ({
  useCastings: () => ({ rows: [] }),
  useCallSheets: () => ({ rows: [] }),
  useProjectLocations: () => ({ rows: [] }),
  useShootDays: () => ({ rows: [] }),
  locationKey: (name: string | null | undefined) => (name ?? '').trim().toUpperCase(),
}));
vi.mock('@/lib/film/dates', () => ({ dateOfDayMap: () => new Map() }));
vi.mock('@/lib/film/places', () => ({ placeResolver: () => () => '' }));
vi.mock('@/lib/supabase/casting', () => ({ listAllCandidates: async () => [] }));
vi.mock('@/lib/roles/capabilities', () => ({
  useMyCapabilities: () => ({ caps: t.caps, can: (key: string) => t.caps.has(key), loading: false, error: false }),
}));
vi.mock('@/lib/os/viewAs', () => ({
  useViewAs: () => 'owner',
  effectiveOwner: (real: boolean, mode: string) => real && mode === 'owner',
}));

import { BrainIslandControls } from './BrainIslandControls';

const ALL_TABS = new Set<StudioTab>(['overview', 'library', 'scenes', 'production', 'post', 'promos', 'pitch', 'share']);

afterEach(() => { cleanup(); vi.clearAllMocks(); });

async function reported(onControls: ReturnType<typeof vi.fn>): Promise<BrainControl[]> {
  await act(async () => {});
  await waitFor(() => expect(onControls).toHaveBeenCalled());
  const calls = onControls.mock.calls as Array<[BrainControl[]]>;
  return calls[calls.length - 1][0];
}

describe('the island’s brain controls, wired (B2)', () => {
  it('a viewer who can decide casting is offered the cast control for the blocked scene', async () => {
    t.scenes = [scene];
    t.caps = new Set(['casting.decide']);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    const cast = controls.find((c) => c.id === 'need:scenes:cast');
    expect(cast).toBeDefined();
    expect(cast!.place).toEqual({ kind: 'studio', tab: 'production', view: 'crew' });
    expect(cast!.label).toContain('MARA');
  });

  it('a viewer who cannot decide casting is never offered it', async () => {
    t.scenes = [scene];
    t.caps = new Set(['budget.write']);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls.map((c) => c.id)).not.toContain('need:scenes:cast');
  });

  it('a project with nothing blocked reports no controls — the brain stays quiet', async () => {
    t.scenes = [];
    t.caps = new Set(['casting.decide']);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls).toEqual([]);
  });

  it('a control whose fix place is on a hidden tab is not offered', async () => {
    t.scenes = [scene];
    t.caps = new Set(['casting.decide']);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={new Set<StudioTab>(['overview', 'scenes'])} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls.map((c) => c.id)).not.toContain('need:scenes:cast');
  });
});
