import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_SIGNALS } from '../os/progress';
import type { BriefQuestion } from '../brief/core';
import { cavernRooms, domainsRead } from './cavern';
import { projectNeeds } from './needs';
import { clearSharedBrainReads, fetchBrainInput, type BrainViewerContext } from './assemble';

// The one assembly, fed by mocked wrappers: every domain's bundle is a
// knob, so the tests can prove the full read assembles — and that a
// failed bundle leaves its domain honestly out, never guessed.
const t = vi.hoisted(() => ({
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

vi.mock('@/lib/studio', () => ({ studio: t.studio }));
vi.mock('@/lib/breakdown', () => ({ breakdown: t.breakdown }));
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
vi.mock('@/lib/guides', () => ({ loadGuideProgress: t.loadGuideProgress }));
vi.mock('@/lib/film/items', () => ({ listItems: async () => [] }));
vi.mock('@/lib/formats/formats', () => ({ loadFormats: async () => [] }));
vi.mock('@/lib/os/uiPrefs', () => ({ loadUiPrefs: t.loadUiPrefs }));
// The shared fact reads (lib/os/facts) pass straight through to the mocked loaders: their caching has its own test.
vi.mock('@/lib/os/facts', () => ({
  readAnswers: (id: string) => t.loadAnswers(id),
}));

const OWNER: BrainViewerContext = { userId: 'u1', isOwner: true, role: null };

const question: BriefQuestion = {
  key: 'genre', phase: 'development', label: 'Genre', hint: '', kind: 'one',
  options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }],
  unit: null, min_value: null, max_value: null, ask_when: {}, position: 0,
};

/** Every bundle loads, and every domain has something to say. */
function wireFullHouse() {
  t.studio.listProjectScenes.mockResolvedValue([
    { id: 'a', status: 'planned', shoot_day: 1, location: 'HARBOR', location_id: 'l1' },
  ]);
  t.studio.listCharacters.mockResolvedValue([{ id: 'c1', name: 'MAYA' }]);
  t.studio.listSceneCharacters.mockResolvedValue([{ scene_id: 'a', character_id: 'c1' }]);
  t.getCastingsForProject.mockResolvedValue({}); // nobody cast — MAYA blocks the scene
  t.breakdown.listElements.mockResolvedValue([{ id: 'e1', name: 'Lantern', status: 'ready' }]);
  t.breakdown.listTags.mockResolvedValue([{ element_id: 'e1', scene_id: 'a' }]);
  t.studio.listShots.mockResolvedValue([{ scene_id: 'a' }]);
  t.studio.listCallSheets.mockResolvedValue([]);
  t.studio.listShootDays.mockResolvedValue([{ day_number: 1, shoot_date: '2026-10-03' }]);
  t.fetchProjectSignals.mockResolvedValue({ ...EMPTY_SIGNALS, project_type: 'Short Film' });
  t.studio.listSceneMedia.mockResolvedValue([]);
  t.studio.listLocations.mockResolvedValue([{ id: 'l1', name: 'Harbor', status: 'confirmed', permit: 'owned' }]);
  t.listAllCandidates.mockResolvedValue([{ character_name: 'MAYA', status: 'shortlisted' }]);
  t.studio.listDocuments.mockResolvedValue([]);
  t.getProductionData.mockResolvedValue({
    crew: [{ user_id: 'u2', profiles: { username: 'sam' }, craft: 'Director' }],
  });
  t.listSigningRequests.mockResolvedValue([{ status: 'pending', title: 'Location agreement' }]);
  t.studio.listBudgetLines.mockResolvedValue([
    { id: 'b1', category: 'Camera', description: 'Camera package', amount: 0 },
  ]);
  t.studio.listExpenses.mockResolvedValue([]);
  t.studio.listTimesheets.mockResolvedValue([]);
  t.getProjectRow.mockResolvedValue({ budget_approved_at: null });
  t.loadQuestions.mockResolvedValue([question]);
  t.loadAnswers.mockResolvedValue({});
  t.loadUiPrefs.mockResolvedValue({
    show_all_tools: false, seen_tools: [], dismissed: [],
    guide: { hours: 10, experience: 'some', team: 'solo' }, theme: null, places: {},
  });
  t.loadGuideProgress.mockResolvedValue({ workflow: null, done: [], hidden: false });
  t.getMyCraftOn.mockResolvedValue(null);
}

beforeEach(() => {
  clearSharedBrainReads();
  vi.clearAllMocks();
  wireFullHouse();
});

describe('the shared assembly (global brain, layer 1)', () => {
  it('feeds all seven domains when every bundle loads', async () => {
    const assembly = await fetchBrainInput('p1', { viewer: OWNER });
    expect(assembly).not.toBeNull();
    const read = projectNeeds(assembly!.scenes, assembly!.input);
    const domains = new Set(read.needs.map((n) => n.domain));
    expect(domains).toEqual(new Set(['scenes', 'casting', 'paperwork', 'budget', 'brief', 'guide']));
    expect(domainsRead(assembly!.input)).toEqual(
      new Set(['scenes', 'casting', 'paperwork', 'budget', 'brief', 'guide', 'staffing']),
    );
    const rooms = cavernRooms(read.needs, domainsRead(assembly!.input));
    expect(rooms.map((r) => [r.domain, r.state])).toEqual([
      ['scenes', 'blocked'], ['casting', 'blocked'], ['paperwork', 'blocked'],
      ['budget', 'blocked'], ['brief', 'blocked'], ['guide', 'blocked'], ['staffing', 'flowing'],
    ]);
  });

  it('a failed budget bundle leaves the domain out — its room stays unlit, not peaceful', async () => {
    t.studio.listBudgetLines.mockRejectedValueOnce(new Error('down'));
    const assembly = await fetchBrainInput('p1', { viewer: OWNER });
    expect(assembly).not.toBeNull();
    expect(assembly!.input.budget).toBeUndefined();
    const read = projectNeeds(assembly!.scenes, assembly!.input);
    expect(read.needs.filter((n) => n.domain === 'budget')).toEqual([]);
    const rooms = cavernRooms(read.needs, domainsRead(assembly!.input));
    expect(rooms.find((r) => r.domain === 'budget')?.state).toBe('unlit');
    expect(rooms.find((r) => r.domain === 'scenes')?.state).toBe('blocked');
  });

  it('a failed brief bundle leaves the brief out — its room stays unlit', async () => {
    t.loadAnswers.mockRejectedValueOnce(new Error('down'));
    const assembly = await fetchBrainInput('p1', { viewer: OWNER });
    expect(assembly).not.toBeNull();
    expect(assembly!.input.brief).toBeUndefined();
    const read = projectNeeds(assembly!.scenes, assembly!.input);
    expect(read.needs.filter((n) => n.domain === 'brief')).toEqual([]);
    const rooms = cavernRooms(read.needs, domainsRead(assembly!.input));
    expect(rooms.find((r) => r.domain === 'brief')?.state).toBe('unlit');
  });

  it('a failed paperwork bundle still lets signatures speak — a need is proof the room was reached', async () => {
    t.studio.listDocuments.mockRejectedValueOnce(new Error('down'));
    const assembly = await fetchBrainInput('p1', { viewer: OWNER });
    expect(assembly).not.toBeNull();
    expect(assembly!.input.paperwork).toBeUndefined();
    const read = projectNeeds(assembly!.scenes, assembly!.input);
    expect(read.needs.map((n) => n.id)).toContain('paperwork:signing');
    const rooms = cavernRooms(read.needs, domainsRead(assembly!.input));
    expect(rooms.find((r) => r.domain === 'paperwork')?.state).toBe('blocked');
  });

  it('the base bundle failing means no read at all', async () => {
    t.studio.listProjectScenes.mockRejectedValueOnce(new Error('down'));
    expect(await fetchBrainInput('p1', { viewer: OWNER })).toBeNull();
  });

  it('a caller-held brief wins over the fetched one — its loaders are not consulted', async () => {
    t.loadQuestions.mockRejectedValue(new Error('down'));
    t.loadAnswers.mockRejectedValue(new Error('down'));
    const held = { questions: [question], answers: { genre: 'a' }, format: 'film' };
    const assembly = await fetchBrainInput('p1', { viewer: OWNER, brief: held });
    expect(assembly).not.toBeNull();
    expect(assembly!.input.brief).toEqual(held);
    expect(t.loadQuestions).not.toHaveBeenCalled();
    expect(t.loadAnswers).not.toHaveBeenCalled();
  });

  it('without a named viewer the guide is never computed — its room stays unlit', async () => {
    const assembly = await fetchBrainInput('p1');
    expect(assembly).not.toBeNull();
    expect(assembly!.input.guide).toBeUndefined();
    expect(t.loadGuideProgress).not.toHaveBeenCalled();
    const rooms = cavernRooms(
      projectNeeds(assembly!.scenes, assembly!.input).needs,
      domainsRead(assembly!.input),
    );
    expect(rooms.find((r) => r.domain === 'guide')?.state).toBe('unlit');
    // …while the domains that need no viewer still arrive whole.
    expect(rooms.find((r) => r.domain === 'brief')?.state).toBe('blocked');
    expect(rooms.find((r) => r.domain === 'budget')?.state).toBe('blocked');
  });

  it('a viewer with no guide profile has no guide in the read', async () => {
    t.loadUiPrefs.mockResolvedValue({
      show_all_tools: false, seen_tools: [], dismissed: [], guide: null, theme: null, places: {},
    });
    const assembly = await fetchBrainInput('p1', { viewer: OWNER });
    expect(assembly).not.toBeNull();
    expect(assembly!.input.guide).toBeUndefined();
  });
});

describe('the shared read (one assembly for Home, the island and the hub)', () => {
  it('concurrent asks for one project and viewer ride one assembly', async () => {
    const [a, b, c] = await Promise.all([
      fetchBrainInput('p1', { viewer: OWNER }, { shared: true }),
      fetchBrainInput('p1', { viewer: OWNER }, { shared: true }),
      fetchBrainInput('p1', { viewer: OWNER }, { shared: true }),
    ]);
    expect(a).not.toBeNull();
    expect(b).toBe(a);
    expect(c).toBe(a);
    expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(1);
  });

  it('a read still pending past the TTL is still shared; the TTL starts when it lands', async () => {
    vi.useFakeTimers();
    try {
      let release!: () => void;
      const slow = new Promise<never[]>((go) => { release = () => go([]); });
      t.studio.listProjectScenes.mockReturnValueOnce(slow);
      const first = fetchBrainInput('p1', { viewer: OWNER }, { shared: true });
      await vi.advanceTimersByTimeAsync(60_000); // far past the TTL while the read is still out
      const second = fetchBrainInput('p1', { viewer: OWNER }, { shared: true });
      release();
      expect(await second).toBe(await first);
      expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(1);
      // landed just now: reused; ten seconds later: read again
      await fetchBrainInput('p1', { viewer: OWNER }, { shared: true });
      expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(11_000);
      await fetchBrainInput('p1', { viewer: OWNER }, { shared: true });
      expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(2);
    } finally { vi.useRealTimers(); }
  });

  it('a different project or viewer is its own assembly', async () => {
    await fetchBrainInput('p1', { viewer: OWNER }, { shared: true });
    await fetchBrainInput('p2', { viewer: OWNER }, { shared: true });
    await fetchBrainInput('p1', { viewer: { ...OWNER, isOwner: false } }, { shared: true });
    expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(3);
  });

  it('a held brief makes the read the caller\'s own: never shared', async () => {
    await fetchBrainInput('p1', { viewer: OWNER }, { shared: true });
    await fetchBrainInput('p1', { viewer: OWNER, brief: { questions: [], answers: {}, format: 'film' } as never }, { shared: true });
    expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(2);
  });

  it('asks for one project at the same moment read its rows once, whoever asks and with what', async () => {
    const [hub, island] = await Promise.all([
      fetchBrainInput('p1', { viewer: OWNER, brief: { questions: [], answers: {}, format: 'film' } as never }),
      fetchBrainInput('p1', { viewer: { ...OWNER, isOwner: false } }, { shared: true }),
    ]);
    expect(hub).not.toBeNull();
    expect(island).not.toBeNull();
    expect(hub).not.toBe(island); // each caller still gets its own read: the hub's brief, the island's viewer
    expect(hub?.input.brief?.format).toBe('film');
    expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(1);
    expect(t.studio.listBudgetLines).toHaveBeenCalledTimes(1);
    expect(t.getProjectRow).toHaveBeenCalledTimes(1);
    // once it has landed, the next ask reads fresh
    await fetchBrainInput('p1', { viewer: OWNER });
    expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(2);
  });

  it('an unshared ask always reads fresh', async () => {
    await fetchBrainInput('p1', { viewer: OWNER });
    await fetchBrainInput('p1', { viewer: OWNER });
    expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(2);
  });

  it('a failed read is not kept: the next ask tries again', async () => {
    t.studio.listProjectScenes.mockRejectedValueOnce(new Error('down'));
    expect(await fetchBrainInput('p1', { viewer: OWNER }, { shared: true })).toBeNull();
    await Promise.resolve();
    expect(await fetchBrainInput('p1', { viewer: OWNER }, { shared: true })).not.toBeNull();
  });

  it('clearing forgets a project so a save shows up at once', async () => {
    await fetchBrainInput('p1', { viewer: OWNER }, { shared: true });
    clearSharedBrainReads('p1');
    await fetchBrainInput('p1', { viewer: OWNER }, { shared: true });
    expect(t.studio.listProjectScenes).toHaveBeenCalledTimes(2);
  });
});
