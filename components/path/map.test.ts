import { describe, expect, it } from 'vitest';
import { PHASES, type FormatRules } from '@/lib/os/phases';
import { computeProgress, EMPTY_SIGNALS, MILESTONES, TOOLS, type ProjectSignals } from '@/lib/os/progress';
import { toPackShape, composeShape, FULL_SHAPE } from '@/lib/os/studio-sections';
import { packLens, packShows, pathMap, placeToolKey, regionLine, type MapPack } from './map';

const signals = (patch: Partial<ProjectSignals> = {}): ProjectSignals => ({ ...EMPTY_SIGNALS, status: 'concept', project_type: 'Short Film', ...patch });

// A pack that is not shot on a set, as creative core B shapes one (`layers = {core}`): the Studio's core tools only.
const CORE_TOOLS = new Set(['production:revisions', 'production:money', 'production:paperwork', 'production:po', 'production:comms']);
const CORE_ONLY: MapPack = {
  shows: (key) => key.startsWith('library:') || key === 'share' || key === 'post:pipeline' || key === 'office:print' || CORE_TOOLS.has(key),
  word: (key) => (key === 'production:revisions' ? 'Drafts' : undefined),
};

// A music-ish pack on today's rules: its own stage words, no prep stage, the film-only milestones left out.
const MUSIC: FormatRules = {
  phase_labels: {
    development: { label: 'Idea', abbr: 'IDEA' }, production: { label: 'Make', abbr: 'MAKE' },
    'post-production': { label: 'Finish', abbr: 'FIN' }, delivery: { label: 'Share', abbr: 'OUT' },
  },
  skip_phases: ['pre-production'],
  skip_milestones: ['characters', 'casting', 'casting-complete', 'shots', 'schedule', 'call-sheet', 'wrap-first', 'wrap-all', 'breakdown', 'locations', 'permits', 'festival'],
};

describe('pathMap', () => {
  it('draws a film exactly as its progress reads: five regions in its words, every milestone and tool in place', () => {
    const progress = computeProgress(signals({ logline: true, scripts: 1 }));
    const map = pathMap(progress)!;
    expect(map.regions.map((r) => r.label)).toEqual(PHASES.map((p) => p.label));
    expect(map.regions.flatMap((r) => r.places.map((p) => p.id))).toEqual(MILESTONES.filter((m) => !m.formats).map((m) => m.id));
    expect(map.regions.flatMap((r) => r.tools.map((t) => t.id)).sort()).toEqual(TOOLS.map((t) => t.id).sort());
    expect(map.hereIndex).toBe(0);
    expect(map.regions.map((r) => r.state)).toEqual(['here', 'ahead', 'ahead', 'ahead', 'ahead']);
    // Counts are the phase panel's own.
    map.regions.forEach((r, i) => { expect([r.reached, r.of]).toEqual([progress.phases[i].done, progress.phases[i].total]); });
  });

  it('pins "you are here" on the first open place of the current stage', () => {
    const map = pathMap(computeProgress(signals({ logline: true, scripts: 1 })))!;
    expect(map.here).toEqual({ region: 0, placeId: 'characters', label: 'Build a character' });
    const pins = map.regions.flatMap((r) => r.places.filter((p) => p.here));
    expect(pins.map((p) => p.id)).toEqual(['characters']);
  });

  it('with the current stage done, pins a place left open behind it, without calling it late', () => {
    const map = pathMap(computeProgress(signals({ status: 'pre-production', crew_confirmed: 1, breakdown_elements: 1, revisions: 1, castings: 1, cast_roles: 1, cast_roles_cast: 1, shots: 1, budget_lines: 1, budget_approved: true, call_sheets: 1, call_sheets_issued: 1, locations: 1, locations_confirmed: 1, scripts: 1 })))!;
    expect(map.hereIndex).toBe(1);
    expect(map.here?.region).toBe(0);
    expect(regionLine(map.regions[0])).toMatch(/of \d+ reached/);
    expect(regionLine(map.regions[0])).not.toMatch(/late|overdue|behind/i);
  });

  it('shows what a project picked up and what it picks up later', () => {
    const map = pathMap(computeProgress(signals()))!;
    expect(map.regions[0].tools.every((t) => t.picked)).toBe(true);
    expect(map.regions[1].tools.some((t) => t.picked)).toBe(false);
    // Work already started opens a tool early.
    const early = pathMap(computeProgress(signals({ budget_lines: 2 })))!;
    expect(early.regions[1].tools.find((t) => t.id === 'budget')).toMatchObject({ picked: true, early: true });
  });

  it('a pack not shot on a set sees no set tools on its map, in its own words', () => {
    const map = pathMap(computeProgress(signals({ project_type: 'Single', format: MUSIC })), CORE_ONLY)!;
    expect(map.regions.map((r) => r.label)).toEqual(['Idea', 'Make', 'Finish', 'Share']);
    const tools = map.regions.flatMap((r) => r.tools);
    const ids = tools.map((t) => t.id);
    for (const film of ['schedule', 'onset', 'breakdown', 'crew', 'scenes', 'story'] as const) expect(ids).not.toContain(film);
    expect(tools.find((t) => t.id === 'revisions')?.label).toBe('Drafts');
    const places = map.regions.flatMap((r) => r.places.map((p) => p.id));
    for (const film of ['call-sheet', 'wrap-all', 'casting', 'schedule']) expect(places).not.toContain(film);
  });

  it('the same pack with Film beside it gets the set tools back', () => {
    const withFilm: MapPack = { shows: (key) => CORE_ONLY.shows(key) || key.startsWith('production:') || key === 'scenes' || key === 'story' };
    const ids = pathMap(computeProgress(signals({ project_type: 'Music Video', format: MUSIC })), withFilm)!.regions.flatMap((r) => r.tools.map((t) => t.id));
    expect(ids).toContain('schedule');
    expect(ids).toContain('onset');
  });

  it('a project with no stages has no map', () => {
    expect(pathMap(computeProgress(signals({ project_type: 'Notes', format: { phase_labels: {}, skip_phases: [], skip_milestones: [], phased: false } })))).toBeNull();
  });

  it('marks a milestone the brief rules out as not for this project, counted nowhere', () => {
    const map = pathMap(computeProgress(signals({ status: 'delivery', answers: { goal: 'personal' } })))!;
    const delivery = map.regions[map.regions.length - 1];
    expect(delivery.places.find((p) => p.id === 'festival')?.state).toBe('not-for');
    expect(delivery.of).toBe(progressTotal(delivery.places));
  });
});

const progressTotal = (places: { state: string }[]) => places.filter((p) => p.state !== 'not-for').length;

describe('placeToolKey', () => {
  it('names a place by the key the Studio lists its tool under', () => {
    expect(placeToolKey({ kind: 'studio', tab: 'production', view: 'schedule' })).toBe('production:schedule');
    expect(placeToolKey({ kind: 'studio', tab: 'production', view: 'story' })).toBe('story');
    expect(placeToolKey({ kind: 'studio', tab: 'production', view: 'colour' })).toBe('post:colour');
    expect(placeToolKey({ kind: 'studio', tab: 'production', section: 'print' })).toBe('office:print');
    expect(placeToolKey({ kind: 'studio', tab: 'story', section: 'scenes' })).toBe('scenes');
    expect(placeToolKey({ kind: 'studio', tab: 'library' })).toBe('library:references');
    expect(placeToolKey({ kind: 'studio', tab: 'library', section: 'promos' })).toBe('library:promos');
    expect(placeToolKey({ kind: 'studio', tab: 'post' })).toBe('post:review');
    expect(placeToolKey({ kind: 'studio', tab: 'post', section: 'pipeline' })).toBe('post:pipeline');
    expect(placeToolKey({ kind: 'studio', tab: 'share' })).toBe('share');
  });
  it('leaves the places every project has to every project', () => {
    expect(placeToolKey({ kind: 'hub', anchor: 'production' })).toBeNull();
    expect(placeToolKey({ kind: 'path', path: '/editor' })).toBeNull();
    expect(packShows(CORE_ONLY, { kind: 'path', path: '/portfolio' })).toBe(true);
    expect(packShows(null, { kind: 'studio', tab: 'production', view: 'schedule' })).toBe(true);
  });
});

describe('packLens (creative core B shapes)', () => {
  const podcast = toPackShape({ layers: ['core', 'story'], tools: [], words: { sections: { post: 'Edit' }, tools: { 'production:revisions': 'Drafts' } } });
  const film = FULL_SHAPE;
  const toolsOf = (lens: MapPack) => pathMap(computeProgress(signals({ project_type: 'Single', format: MUSIC })), lens)!.regions.flatMap((r) => r.tools);

  it("a pack without the production layer loses the set tools and keeps its own names", () => {
    const tools = toolsOf(packLens(podcast));
    const ids = tools.map((t) => t.id);
    for (const set of ['schedule', 'onset', 'breakdown', 'crew']) expect(ids).not.toContain(set);
    expect(ids).toContain('story');
    expect(tools.find((t) => t.id === 'revisions')?.label).toBe('Drafts');
  });

  it('a film companion brings the set tools back', () => {
    const ids = toolsOf(packLens(composeShape(podcast, [film]))).map((t) => t.id);
    expect(ids).toContain('schedule');
    expect(ids).toContain('onset');
  });

  it("film's own shape shows every tool its stages open", () => {
    const progress = computeProgress(signals());
    expect(pathMap(progress, packLens(film))!.regions.flatMap((r) => r.tools.map((t) => t.id)).sort()).toEqual(TOOLS.map((t) => t.id).sort());
  });
});
