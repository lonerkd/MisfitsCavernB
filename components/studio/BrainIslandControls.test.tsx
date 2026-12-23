// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import type { BrainControl } from '@/lib/brain';
import { clearSharedBrainReads } from '@/lib/brain/assemble';
import type { StudioTab } from '@/lib/os/progress';

// The island's controls, wired through the ONE shared assembly: the
// wrappers the assembly reads are the mocks, so the real assembly, the
// real needs-read and the real control derivation all run. The knobs
// are the scene rows, the budget lines and the viewer's capabilities.
const t = vi.hoisted(() => ({
  caps: new Set<string>(),
  proposal: [] as Array<Record<string, unknown>>,
  scenes: [] as Array<Record<string, unknown>>,
  budgetLines: [] as Array<Record<string, unknown>>,
  decisions: [] as Array<{ need_id: string; decision: string; reason: string | null; created_at: string; updated_at: string }>,
  record: vi.fn(async (..._args: unknown[]) => undefined),
  studio: {
    listProjectScenes: vi.fn(), listCharacters: vi.fn(), listSceneCharacters: vi.fn(),
    listShots: vi.fn(), listCallSheets: vi.fn(), listShootDays: vi.fn(), listSceneMedia: vi.fn(),
    listLocations: vi.fn(), listDocuments: vi.fn(), listBudgetLines: vi.fn(),
    listExpenses: vi.fn(), listTimesheets: vi.fn(),
  },
  breakdown: { listElements: vi.fn(), listTags: vi.fn() },
  getCastingsForProject: vi.fn(), listAllCandidates: vi.fn(),
  getProductionData: vi.fn(), getProjectRow: vi.fn(),
  listSigningRequests: vi.fn(), fetchProjectSignals: vi.fn(), getMyCraftOn: vi.fn(),
  loadQuestions: vi.fn(), loadAnswers: vi.fn(),
  loadGuideProgress: vi.fn(), loadUiPrefs: vi.fn(),
}));

vi.mock('./StudioContext', () => ({
  useStudio: () => ({
    project: { id: 'p1' }, userId: 'u1', isOwner: false,
    scenes: { status: 'loading', rows: [] }, sceneLines: new Map(), castOf: () => [], doubtfulSceneOrdinals: new Set(),
  }),
}));
vi.mock('@/lib/studio', () => ({ studio: t.studio }));
vi.mock('@/lib/breakdown', () => ({
  breakdown: t.breakdown,
  // D-2's lane reads the breakdown through these hooks; here it stays
  // unloaded, so these tests exercise the needs wiring only — the lane
  // has its own test file.
  useBreakdown: () => ({ status: 'loading' }),
  useBreakdownMemory: () => null,
}));
vi.mock('@/lib/studio/stripboard-proposal', () => ({ proposeBoard: () => t.proposal }));
vi.mock('@/lib/supabase/casting', () => ({
  getCastingsForProject: t.getCastingsForProject,
  listAllCandidates: t.listAllCandidates,
}));
vi.mock('@/lib/supabase/project-hub', () => ({
  getProductionData: t.getProductionData,
  getProjectRow: t.getProjectRow,
}));
vi.mock('@/lib/supabase/signing', () => ({ listSigningRequests: t.listSigningRequests }));
vi.mock('@/lib/supabase/progress', () => ({ fetchProjectSignals: t.fetchProjectSignals, readSignals: (id: string) => t.fetchProjectSignals(id) }));
vi.mock('@/lib/supabase/crew-management', () => ({ getMyCraftOn: t.getMyCraftOn }));
vi.mock('@/lib/brief', () => ({ loadQuestions: t.loadQuestions, loadAnswers: t.loadAnswers }));
vi.mock('@/lib/film/items', () => ({ listItems: async () => [] }));
vi.mock('@/lib/formats/formats', () => ({ loadFormats: async () => [] }));
vi.mock('@/lib/guides', () => ({ loadGuideProgress: t.loadGuideProgress }));
// The shared fact reads (lib/os/facts) pass straight through to the mocked loaders: their caching has its own test.
vi.mock('@/lib/os/facts', () => ({
  readAnswers: (id: string) => t.loadAnswers(id),
}));
vi.mock('@/lib/os/uiPrefs', () => ({
  loadUiPrefs: t.loadUiPrefs,
  // WF-1: the component resolves the viewer's guidance state from their
  // prefs — the default here is guidance on, as a fresh account reads.
  useUiPrefs: () => ({
    prefs: { guidance: { off: false, mutedProjects: [] as string[] } },
    loaded: true, failed: false, save: vi.fn(),
  }),
}));
vi.mock('@/lib/roles/capabilities', () => ({
  useMyCapabilities: () => ({ caps: t.caps, can: (key: string) => t.caps.has(key), loading: false, error: false }),
}));
vi.mock('@/lib/os/viewAs', () => ({
  useViewAs: () => 'owner',
  effectiveOwner: (real: boolean, mode: string) => real && mode === 'owner',
}));
vi.mock('@/lib/os/hooks', () => ({
  useCurrentUser: () => ({ user: { id: 'u1', role: null } }),
}));
vi.mock('@/lib/supabase/brain-decisions', () => ({
  listMyBrainDecisions: async () => t.decisions,
  recordBrainDecision: (...args: unknown[]) => t.record(...args),
  clearBrainDecision: async () => {},
}));

import { BrainIslandControls } from './BrainIslandControls';
import type { BriefQuestion } from '@/lib/brief/core';

const ALL_TABS = new Set<StudioTab>(['overview', 'story', 'library', 'production', 'post', 'share']);

/** One unanswered brief question in the given phase — an open brief need, whose fix place is the hub. */
const question = (phase: BriefQuestion['phase'], key: string, label: string): BriefQuestion => ({
  key, phase, label, hint: '', kind: 'one',
  options: [{ id: 'a', label: 'A' }], unit: null, min_value: null, max_value: null,
  ask_when: {}, position: 1,
});

const scene = { id: 's1', status: null, shoot_day: 1, location: null, location_id: null };

/** A project whose only problem is the scene the knobs describe. */
function wire() {
  t.studio.listProjectScenes.mockImplementation(async () => t.scenes);
  t.studio.listCharacters.mockResolvedValue([{ id: 'c1', name: 'MARA' }]);
  t.studio.listSceneCharacters.mockResolvedValue([{ scene_id: 's1', character_id: 'c1' }]);
  t.getCastingsForProject.mockResolvedValue({});
  t.breakdown.listElements.mockResolvedValue([{ id: 'e1', name: 'Lantern', status: 'ready' }]);
  t.breakdown.listTags.mockResolvedValue([{ element_id: 'e1', scene_id: 's1' }]);
  t.studio.listShots.mockResolvedValue([{ scene_id: 's1' }]);
  t.studio.listCallSheets.mockResolvedValue([]);
  t.studio.listShootDays.mockResolvedValue([{ day_number: 1, shoot_date: '2026-10-03' }]);
  t.fetchProjectSignals.mockResolvedValue(null);
  t.studio.listSceneMedia.mockResolvedValue([]);
  t.studio.listLocations.mockResolvedValue([]);
  t.listAllCandidates.mockResolvedValue([]);
  t.studio.listDocuments.mockResolvedValue([]);
  t.getProductionData.mockResolvedValue({ crew: [] });
  t.listSigningRequests.mockResolvedValue([]);
  t.studio.listBudgetLines.mockImplementation(async () => t.budgetLines);
  t.studio.listExpenses.mockResolvedValue([]);
  t.studio.listTimesheets.mockResolvedValue([]);
  t.getProjectRow.mockResolvedValue({ budget_approved_at: '2026-01-01T00:00:00Z' });
  t.loadQuestions.mockResolvedValue([]);
  t.loadAnswers.mockResolvedValue({});
  t.loadUiPrefs.mockResolvedValue({ guide: null });
  t.loadGuideProgress.mockResolvedValue({ workflow: null, done: [], hidden: false });
  t.getMyCraftOn.mockResolvedValue(null);
}

beforeEach(() => {
  clearSharedBrainReads();
  vi.clearAllMocks();
  t.scenes = [];
  t.proposal = [];
  t.budgetLines = [];
  t.decisions = [];
  t.caps = new Set();
  wire();
});
afterEach(() => { cleanup(); });

async function reported(onControls: ReturnType<typeof vi.fn>): Promise<BrainControl[]> {
  // The assembly is a chain of mocked fetches; let it fully settle.
  for (let i = 0; i < 6; i++) await act(async () => {});
  expect(onControls).toHaveBeenCalled();
  const calls = onControls.mock.calls as Array<[BrainControl[]]>;
  return calls[calls.length - 1][0];
}

describe('the island’s brain controls, wired through the shared assembly', () => {
  it('a viewer who can decide casting is offered the cast control for the blocked scene', async () => {
    t.scenes = [scene];
    t.caps = new Set(['casting.decide']);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    const cast = controls.find((c) => c.id === 'need:scenes:cast');
    expect(cast).toBeDefined();
    expect(cast!.place).toEqual({ kind: 'studio', tab: 'production', view: 'cast' });
    expect(cast!.label).toContain('MARA');
    // The island's second pill button says why (owner default A, 2026-12-21).
    expect(cast!.why).toMatch(/Only the project owner|your role can|Anyone who can shape/);
  });

  it('a viewer who cannot decide casting is never offered it — but their own need still surfaces', async () => {
    t.scenes = [scene];
    t.budgetLines = [{ id: 'b1', category: 'Camera', description: 'Camera package', amount: 0 }];
    t.caps = new Set(['budget.write']);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls.map((c) => c.id)).not.toContain('need:scenes:cast');
    expect(controls.map((c) => c.id)).toContain('need:budget:unestimated');
  });

  it('a budget need reaches the island through the shared assembly', async () => {
    t.budgetLines = [{ id: 'b1', category: 'Camera', description: 'Camera package', amount: 0 }];
    t.caps = new Set(['budget.write']);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    const budget = controls.find((c) => c.id === 'need:budget:unestimated');
    expect(budget).toBeDefined();
    expect(budget!.place).toEqual({ kind: 'studio', tab: 'production', view: 'money' });
    expect(budget!.label).toContain('Camera package');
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
    render(<BrainIslandControls shownTabs={new Set<StudioTab>(['overview', 'story'])} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls.map((c) => c.id)).not.toContain('need:scenes:cast');
  });

  // The owner's Dec 3 2026 deck: both pills were brief needs, and both were
  // dead — the brief is answered on the hub, and Studio's navigator can only
  // switch Studio tabs, so a brief control rendered, took the jump key, and
  // did nothing. Studio offers only what Studio can open; the brief belongs
  // to the hub's context (HubIslandControls), where it works.
  it('a brief-only project offers Studio nothing — the brief is the hub’s context, not Studio’s', async () => {
    t.loadQuestions.mockResolvedValue([
      question('development', 'when', "When it's set"),
      question('pre-production', 'budget-level', 'Budget level'),
    ]);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls).toEqual([]);
  });

  it('brief needs never eat Studio’s slots: the Studio need below them still surfaces', async () => {
    t.loadQuestions.mockResolvedValue([
      question('development', 'when', "When it's set"),
      question('pre-production', 'budget-level', 'Budget level'),
    ]);
    t.budgetLines = [{ id: 'b1', category: 'Camera', description: 'Camera package', amount: 0 }];
    t.caps = new Set(['budget.write']);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls.map((c) => c.id)).toEqual(['need:budget:unestimated']);
  });
});

describe('the island’s memory (layer 2)', () => {
  it('a need I already dismissed — persisted in my decision log — is never offered again', async () => {
    t.scenes = [scene];
    t.caps = new Set(['casting.decide']);
    t.decisions = [{ need_id: 'scenes:cast', decision: 'dismissed', reason: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' }];
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls.map((c) => c.id)).not.toContain('need:scenes:cast');
  });

  it('every control carries its dismissal, and using it writes the decision to my log', async () => {
    t.scenes = [scene];
    t.caps = new Set(['casting.decide']);
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    const cast = controls.find((c) => c.id === 'need:scenes:cast');
    expect(cast?.dismiss).toBeTypeOf('function');
    await act(async () => { cast!.dismiss!(); });
    expect(t.record).toHaveBeenCalledWith('p1', 'scenes:cast', 'u1', 'dismissed', undefined);
    // And once dismissed, the control leaves the deck.
    await waitFor(() => {
      const calls = onControls.mock.calls as Array<[BrainControl[]]>;
      expect(calls[calls.length - 1][0].map((c) => c.id)).not.toContain('need:scenes:cast');
    });
  });
});

describe('the island’s suggestion lane (D-2)', () => {
  const proposal = [{ day: 1, sceneIds: ['s1'], locations: ['HARBOR'], eighths: 8, night: false, over: false }];

  it('an unstarted board is offered when no need takes the deck', async () => {
    t.scenes = [scene];
    t.proposal = proposal;
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls.map((c) => c.id)).toEqual(['suggestion:stripboard:proposal']);
    expect(controls[0].label).toBe('A first board: 1 day');
    expect(controls[0].place).toEqual({ kind: 'studio', tab: 'production', view: 'schedule' });
  });

  it('a need outranks the offer: the offer fills only the free slot', async () => {
    t.scenes = [scene];
    t.caps = new Set(['casting.decide']);
    t.proposal = proposal;
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls.map((c) => c.id)).toEqual(['need:scenes:cast', 'suggestion:stripboard:proposal']);
  });

  it('a dismissed offer never comes back, and dismissing one writes to the same log', async () => {
    t.scenes = [scene];
    t.proposal = proposal;
    t.decisions = [{ need_id: 'stripboard:proposal', decision: 'dismissed', reason: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' }];
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    expect(controls.map((c) => c.id)).not.toContain('suggestion:stripboard:proposal');
  });

  it('dismissing the offer records it under the suggestion’s id', async () => {
    t.scenes = [scene];
    t.proposal = proposal;
    const onControls = vi.fn();
    render(<BrainIslandControls shownTabs={ALL_TABS} onControls={onControls} />);
    const controls = await reported(onControls);
    const offer = controls.find((c) => c.id === 'suggestion:stripboard:proposal');
    expect(offer?.dismiss).toBeTypeOf('function');
    await act(async () => { offer!.dismiss!(); });
    expect(t.record).toHaveBeenCalledWith('p1', 'stripboard:proposal', 'u1', 'dismissed', undefined);
  });
});
