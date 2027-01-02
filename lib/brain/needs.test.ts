import { describe, it, expect } from 'vitest';
import type { BriefQuestion } from '../brief/core';
import type { GuideView } from '../guides/engine';
import { WORKFLOW_BY_ID } from '../guides/workflows';
import type { Phase } from '../os/phases';
import type { ReadinessScene } from '../studio/readiness';
import { placeHref } from '../os/place-href';
import { projectNeeds, type ProjectNeed, type ProjectNeedsInput } from './needs';

const scene = (id: string, patch: Partial<ReadinessScene> = {}): ReadinessScene => ({ id, status: 'planned', shoot_day: 1, ...patch });

const input = (patch: Partial<ProjectNeedsInput> = {}): ProjectNeedsInput => ({
  cast: new Set(['MAYA']),
  castOf: () => ['MAYA'],
  elementsByScene: new Map([['a', [{ name: 'Lantern', status: 'ready' as const }]]]),
  shotsByScene: new Map([['a', 3]]),
  refsByScene: new Map([['a', 1]]),
  dateOfDay: new Map([[1, '2026-10-03']]),
  ...patch,
});

const byId = (needs: ProjectNeed[], id: string) => needs.find((n) => n.id === id);

const PHASES_FOR_TEST: Phase[] = ['development', 'pre-production', 'production'];

describe('the scene needs', () => {
  it('a project with everything in place is clear', () => {
    const r = projectNeeds([scene('a')], input());
    expect(r.needs).toEqual([]);
    expect(r.blockedScenes).toBe(0);
    expect(r.clear).toBe(true);
  });

  it('uncast characters aggregate across the scenes they block', () => {
    const r = projectNeeds(
      [scene('a'), scene('b')],
      input({
        castOf: () => ['MAYA', 'ZED'],
        elementsByScene: new Map([
          ['a', [{ name: 'Lantern', status: 'ready' as const }]],
          ['b', [{ name: 'Lantern', status: 'ready' as const }]],
        ]),
        shotsByScene: new Map([['a', 3], ['b', 2]]),
      }),
    );
    const need = byId(r.needs, 'scenes:cast');
    expect(need).toMatchObject({ domain: 'scenes', capability: 'casting.decide', unblocks: 2, count: 1 });
    expect(need?.detail).toContain('ZED');
    expect(r.blockedScenes).toBe(2);
    expect(r.clear).toBe(false);
  });

  it('a scene whose location is not ready surfaces the location need, placed at Locations', () => {
    const r = projectNeeds(
      [scene('a', { location: 'Harbor' })],
      input({ locations: new Map() }),
    );
    const need = byId(r.needs, 'scenes:location');
    expect(need).toMatchObject({ domain: 'scenes', capability: null, unblocks: 1, count: 1 });
    expect(need?.detail).toContain('HARBOR');
    expect(need?.detail).toMatch(/^Lock down /);
    expect(need?.place).toEqual({ kind: 'studio', tab: 'production', view: 'locations' });
  });

  it('an unbroken scene and a scene waiting on elements are different needs', () => {
    const r = projectNeeds(
      [scene('a'), scene('b')],
      input({
        elementsByScene: new Map([['b', [{ name: 'Coat', status: 'sourcing' as const }]]]),
        shotsByScene: new Map([['a', 1], ['b', 1]]),
      }),
    );
    expect(byId(r.needs, 'scenes:breakdown')).toMatchObject({ unblocks: 1, count: 1 });
    // The readiness surface speaks this detail verbatim (e2e readiness.spec
    // looks for "Break down 2 scenes") — the imperative is the contract.
    expect(byId(r.needs, 'scenes:breakdown')?.detail).toBe('Break down 1 scene');
    const elements = byId(r.needs, 'scenes:elements');
    expect(elements).toMatchObject({ unblocks: 1, count: 1 });
    expect(elements?.detail).toContain('Coat');
  });

  it('shots, undated days and unscheduled scenes each surface', () => {
    const r = projectNeeds(
      [scene('a', { shoot_day: 2 }), scene('b', { shoot_day: null })],
      input({
        elementsByScene: new Map([
          ['a', [{ name: 'Lantern', status: 'ready' as const }]],
          ['b', [{ name: 'Lantern', status: 'ready' as const }]],
        ]),
        shotsByScene: new Map(),
        dateOfDay: new Map([[1, '2026-10-03']]),
      }),
    );
    expect(byId(r.needs, 'scenes:shots')).toMatchObject({ unblocks: 2 });
    expect(byId(r.needs, 'scenes:date-days')).toMatchObject({ count: 1, unblocks: 1 });
    expect(byId(r.needs, 'scenes:date-unscheduled')).toMatchObject({ count: 1, unblocks: 1 });
    // The what-to-do list speaks in verbs, like Cast and Break down do (a status line here read as a report, not a next step).
    expect(byId(r.needs, 'scenes:shots')?.detail).toBe('Plan shots for 2 scenes');
    expect(byId(r.needs, 'scenes:date-days')?.detail).toBe('Date day 2');
    expect(byId(r.needs, 'scenes:date-unscheduled')?.detail).toBe('Schedule 1 scene');
  });

  it('references never become a need, and wrapped scenes need nothing', () => {
    const r = projectNeeds(
      [scene('a'), scene('b', { status: 'wrapped', shoot_day: null })],
      input({ refsByScene: new Map() }),
    );
    expect(r.needs).toEqual([]);
    expect(r.clear).toBe(true);
  });

  it('scene needs come back by how much they gate, biggest first', () => {
    const r = projectNeeds(
      [scene('a'), scene('b'), scene('c')],
      input({
        castOf: (sc) => (sc.id === 'c' ? ['MAYA', 'ZED'] : ['MAYA']),
        elementsByScene: new Map([
          ['a', [{ name: 'Lantern', status: 'ready' as const }]],
          ['b', [{ name: 'Lantern', status: 'ready' as const }]],
          ['c', [{ name: 'Lantern', status: 'ready' as const }]],
        ]),
        shotsByScene: new Map(),
      }),
    );
    const sceneNeeds = r.needs.filter((n) => n.domain === 'scenes');
    expect(sceneNeeds.map((n) => n.id)).toEqual(['scenes:shots', 'scenes:cast']);
    expect(sceneNeeds[0].unblocks).toBe(3);
  });
});

describe('the casting pipeline', () => {
  const castInput = (patch: Partial<ProjectNeedsInput> = {}) => input({
    castOf: (sc) => (sc.id === 'a' ? ['MAYA', 'ZED'] : ['ZED']),
    elementsByScene: new Map([
      ['a', [{ name: 'Lantern', status: 'ready' as const }]],
      ['b', [{ name: 'Lantern', status: 'ready' as const }]],
    ]),
    shotsByScene: new Map([['a', 2], ['b', 2]]),
    candidates: [
      { character_name: 'ZED', status: 'shortlisted' },
      { character_name: 'ZED', status: 'callback' },
      { character_name: 'ZED', status: 'passed' },
      { character_name: 'MAYA', status: 'shortlisted' },
      { character_name: 'RIN', status: 'callback' },
    ],
    ...patch,
  });

  it('a character with candidates in play and nobody cast is a decision waiting', () => {
    const r = projectNeeds([scene('a'), scene('b')], castInput());
    const zed = byId(r.needs, 'casting:ZED');
    expect(zed).toMatchObject({ domain: 'casting', capability: 'casting.decide', count: 2, unblocks: 2 });
    // RIN has a candidate in play but is in no scene: the decision is still open, it just gates nothing yet.
    expect(byId(r.needs, 'casting:RIN')).toMatchObject({ count: 1, unblocks: 0 });
    // MAYA is cast, so her shortlisted candidate is not a need.
    expect(byId(r.needs, 'casting:MAYA')).toBeUndefined();
  });

  it('no candidates read, no casting needs', () => {
    const r = projectNeeds([scene('a')], input({ candidates: undefined }));
    expect(r.needs.filter((n) => n.domain === 'casting')).toEqual([]);
  });
});

describe('the paperwork', () => {
  const paperwork = {
    docs: [],
    locations: [{ id: 'loc1', name: 'Harbor', permit: 'needed' }],
    castings: [{ character_name: 'MAYA', crew_user_id: 'u1' }],
    crew: [
      { user_id: 'u1', username: 'Ana', craft: 'Actor' },
      { user_id: 'u2', username: 'Bo', craft: 'Sound' },
    ],
  };

  it('the gaps the production reads become needs; a permit gates the scenes at its location', () => {
    const r = projectNeeds(
      [scene('a', { location_id: 'loc1' })],
      input({ paperwork, shotsByScene: new Map() }),
    );
    const permit = byId(r.needs, 'paperwork:permit:loc1');
    expect(permit).toMatchObject({ domain: 'paperwork', capability: 'paperwork.write', unblocks: 1 });
    expect(byId(r.needs, 'paperwork:insurance')).toBeDefined();
    expect(byId(r.needs, 'paperwork:release:u1')).toBeDefined();
    expect(byId(r.needs, 'paperwork:contract:u2')).toBeDefined();
  });

  it('signatures still out are one need; signed ones are not', () => {
    const r = projectNeeds([scene('a')], input({
      signing: [
        { status: 'pending', title: 'Location agreement' },
        { status: 'pending', title: 'Release — Ana' },
        { status: 'signed', title: 'Old contract' },
      ],
    }));
    const need = byId(r.needs, 'paperwork:signing');
    expect(need).toMatchObject({ count: 2 });
    expect(need?.detail).toContain('Location agreement');
  });
});

describe('the budget', () => {
  const budget = {
    lines: [
      { id: 'l1', category: 'Camera', amount: 500 },
      { id: 'l2', category: 'Catering', amount: null },
    ],
    spend: [],
    hours: [
      { user_id: 'u1', hours: 6, rate: 25, status: 'submitted' },
      { user_id: 'u2', hours: 4, rate: 25, status: 'approved' },
    ],
    approved: false,
  };

  it('unpriced lines, pending timesheets and the missing approval surface', () => {
    const r = projectNeeds([scene('a')], input({ budget }));
    const unestimated = byId(r.needs, 'budget:unestimated');
    expect(unestimated).toMatchObject({ capability: 'budget.write', count: 1 });
    expect(unestimated?.detail).toContain('Catering');
    expect(byId(r.needs, 'budget:timesheets')).toMatchObject({ count: 1 });
    expect(byId(r.needs, 'budget:timesheets')?.detail).toContain('6h');
    expect(byId(r.needs, 'budget:approve')).toMatchObject({ ownerOnly: true, capability: null });
  });

  it('an approved budget with priced lines and no pending hours is quiet', () => {
    const r = projectNeeds([scene('a')], input({
      budget: { ...budget, lines: [{ id: 'l1', category: 'Camera', amount: 500 }], hours: [], approved: true },
    }));
    expect(r.needs.filter((n) => n.domain === 'budget')).toEqual([]);
  });
});

describe('the brief', () => {
  const q = (key: string, phase: Phase, patch: Partial<BriefQuestion> = {}): BriefQuestion => ({
    key, phase, label: key, hint: '', kind: 'one',
    options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }],
    unit: null, min_value: null, max_value: null, ask_when: {}, position: 0, ...patch,
  });

  it('unanswered questions group by phase, with the next one named', () => {
    const r = projectNeeds([scene('a')], input({
      brief: {
        questions: [q('genre', 'development'), q('tone', 'development'), q('goal', 'development'), q('crew_size', 'pre-production')],
        answers: { genre: 'a' },
        format: 'film',
      },
    }));
    const dev = byId(r.needs, 'brief:development');
    expect(dev).toMatchObject({ domain: 'brief', count: 2 });
    expect(dev?.detail).toContain('1 of 3 answered');
    expect(dev?.detail).toContain('tone');
    expect(byId(r.needs, 'brief:pre-production')).toMatchObject({ count: 1 });
  });

  it('questions the format never asks are not gaps', () => {
    const r = projectNeeds([scene('a')], input({
      brief: {
        questions: [q('episode_count', 'development', { ask_when: { formats: ['series'] } })],
        answers: {},
        format: 'film',
      },
    }));
    expect(r.needs.filter((n) => n.domain === 'brief')).toEqual([]);
  });
});

describe('the guide', () => {
  const gstep = (id: string, phaseIndex: number, done: boolean) => ({
    id, title: `Step ${id}`, phase: PHASES_FOR_TEST[phaseIndex], phaseIndex,
    place: { kind: 'hub' } as const, hours: 2, done, auto: false, learn: false,
    progress: null, reads: [], text: { do: 'Do it' },
  });
  const guide: GuideView = {
    workflow: WORKFLOW_BY_ID['short'],
    depth: 'tips',
    phases: [
      { id: 'development', label: 'Development', index: 0, steps: [gstep('s1', 0, true), gstep('s2', 0, false)], done: 1, total: 2 },
      { id: 'pre-production', label: 'Pre-Production', index: 1, steps: [gstep('s3', 1, false), gstep('s4', 1, false)], done: 0, total: 2 },
      { id: 'production', label: 'Production', index: 2, steps: [gstep('s5', 2, false)], done: 0, total: 1 },
    ],
    currentIndex: 1,
    next: null,
    thisWeek: [],
    hoursLeft: 6,
    weeksLeft: 1,
    totals: { done: 1, total: 5 },
  };
  guide.next = guide.phases[1].steps[0] as GuideView['next'];

  it('steps left behind and the next step surface; the rest of the sequence waits', () => {
    const r = projectNeeds([scene('a')], input({ guide }));
    const guideNeeds = r.needs.filter((n) => n.domain === 'guide');
    expect(guideNeeds.map((n) => n.id)).toEqual(['guide:s2', 'guide:s3']);
  });

  it('no guide, no guide needs', () => {
    const r = projectNeeds([scene('a')], input({ guide: null }));
    expect(r.needs.filter((n) => n.domain === 'guide')).toEqual([]);
  });
});

describe('the whole read', () => {
  it('domains come back grouped: scenes, casting, paperwork, budget, brief, guide', () => {
    const r = projectNeeds([scene('a')], input({
      castOf: () => ['MAYA', 'ZED'],
      candidates: [{ character_name: 'ZED', status: 'shortlisted' }],
      paperwork: { docs: [], locations: [{ id: 'loc1', name: 'Harbor', permit: 'needed' }], castings: [], crew: [] },
      budget: { lines: [{ id: 'l1', category: 'Camera', amount: null }], spend: [], hours: [], approved: true },
      brief: { questions: [{ key: 'genre', phase: 'development', label: 'Genre', hint: '', kind: 'one', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], unit: null, min_value: null, max_value: null, ask_when: {}, position: 0 }], answers: {}, format: 'film' },
    }));
    const domains = r.needs.map((n) => n.domain);
    expect(domains.indexOf('scenes')).toBeLessThan(domains.indexOf('casting'));
    expect(domains.indexOf('casting')).toBeLessThan(domains.indexOf('paperwork'));
    expect(domains.indexOf('paperwork')).toBeLessThan(domains.indexOf('budget'));
    expect(domains.indexOf('budget')).toBeLessThan(domains.indexOf('brief'));
    expect(r.clear).toBe(false);
  });
});

describe('every need carries its place', () => {
  // Home crashed on 2026-12-03 because the location need was built with a
  // place that did not exist (SCENE_PLACE.place): ProjectBrainLine follows
  // the top need's place through placeHref, which reads place.kind. Every
  // need this read can emit, in every domain, must carry a place that
  // placeHref can follow — this block fires every need kind and checks.
  const expectPlaces = (needs: ProjectNeed[]) => {
    expect(needs.length).toBeGreaterThan(0);
    for (const n of needs) {
      expect(n.place, n.id).toBeDefined();
      expect(placeHref(n.place, 'p1'), n.id).toBeTruthy();
    }
  };

  it('every scene need: location, cast, breakdown, elements, shots, both date needs', () => {
    const r = projectNeeds(
      [scene('a', { location: 'Harbor', shoot_day: 2 }), scene('b', { shoot_day: null })],
      input({
        castOf: () => ['MAYA', 'ZED'],
        elementsByScene: new Map([['b', [{ name: 'Coat', status: 'sourcing' as const }]]]),
        shotsByScene: new Map(),
        locations: new Map(),
        dateOfDay: new Map([[1, '2026-10-03']]),
      }),
    );
    expect(r.needs.map((n) => n.id)).toEqual(expect.arrayContaining([
      'scenes:location', 'scenes:cast', 'scenes:breakdown', 'scenes:elements',
      'scenes:shots', 'scenes:date-days', 'scenes:date-unscheduled',
    ]));
    expectPlaces(r.needs);
  });

  it('casting, paperwork and signing needs', () => {
    const r = projectNeeds(
      [scene('a', { location_id: 'loc1' })],
      input({
        candidates: [{ character_name: 'ZED', status: 'shortlisted' }],
        paperwork: {
          docs: [],
          locations: [{ id: 'loc1', name: 'Harbor', permit: 'needed' }],
          castings: [{ character_name: 'MAYA', crew_user_id: 'u1' }],
          crew: [{ user_id: 'u1', username: 'Ana', craft: 'Actor' }],
        },
        signing: [{ status: 'pending', title: 'Location agreement' }],
        shotsByScene: new Map(),
      }),
    );
    expect(r.needs.map((n) => n.id)).toEqual(expect.arrayContaining([
      'casting:ZED', 'paperwork:permit:loc1', 'paperwork:signing',
    ]));
    expectPlaces(r.needs);
  });

  it('budget needs: unpriced lines, pending timesheets, the missing approval', () => {
    const r = projectNeeds([scene('a')], input({
      budget: {
        lines: [{ id: 'l1', category: 'Catering', amount: null }],
        spend: [],
        hours: [{ user_id: 'u1', hours: 6, rate: 25, status: 'submitted' }],
        approved: false,
      },
    }));
    expect(r.needs.map((n) => n.id)).toEqual(expect.arrayContaining([
      'budget:unestimated', 'budget:timesheets', 'budget:approve',
    ]));
    expectPlaces(r.needs);
  });

  it('brief needs', () => {
    const r = projectNeeds([scene('a')], input({
      brief: {
        questions: [{ key: 'genre', phase: 'development', label: 'Genre', hint: '', kind: 'one', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], unit: null, min_value: null, max_value: null, ask_when: {}, position: 0 }],
        answers: {},
        format: 'film',
      },
    }));
    expect(r.needs.map((n) => n.id)).toEqual(['brief:development']);
    expectPlaces(r.needs);
  });

  it('guide needs take their place from the step itself', () => {
    const gstep = (id: string, phaseIndex: number, done: boolean) => ({
      id, title: `Step ${id}`, phase: PHASES_FOR_TEST[phaseIndex], phaseIndex,
      place: { kind: 'studio', tab: 'story', section: 'scenes' } as const, hours: 2, done, auto: false, learn: false,
      progress: null, reads: [], text: { do: 'Do it' },
    });
    const guide: GuideView = {
      workflow: WORKFLOW_BY_ID['short'],
      depth: 'tips',
      phases: [
        { id: 'development', label: 'Development', index: 0, steps: [gstep('s1', 0, false)], done: 0, total: 1 },
        { id: 'pre-production', label: 'Pre-Production', index: 1, steps: [gstep('s2', 1, false)], done: 0, total: 1 },
        { id: 'production', label: 'Production', index: 2, steps: [], done: 0, total: 0 },
      ],
      currentIndex: 1,
      next: null,
      thisWeek: [],
      hoursLeft: 4,
      weeksLeft: 1,
      totals: { done: 0, total: 2 },
    };
    guide.next = guide.phases[1].steps[0] as GuideView['next'];
    const r = projectNeeds([scene('a')], input({ guide }));
    expect(r.needs.map((n) => n.id)).toEqual(['guide:s1', 'guide:s2']);
    expectPlaces(r.needs);
  });
});

describe('the brief need goes to where its answer is felt', () => {
  it('sends a crew question to Crew and an unplaced one to the project page', () => {
    const q = (key: string, options: BriefQuestion['options']): BriefQuestion => ({ key, phase: 'development', label: key, hint: '', kind: 'one', options, unit: null, min_value: null, max_value: null, ask_when: {}, position: 1 } as BriefQuestion);
    const asked = (question: BriefQuestion) => projectNeeds([scene("a")], input({ brief: { questions: [question], answers: {}, format: null } })).needs.find((n) => n.domain === 'brief');
    expect(asked(q('look', [{ id: 'a', label: 'A', implies: { crafts: ['Gaffer'] } }]))?.place).toEqual({ kind: 'studio', tab: 'production', view: 'crew' });
    expect(asked(q('tone', [{ id: 'a', label: 'A' }]))?.place).toEqual({ kind: 'hub', anchor: 'brief' });
  });
});

describe('staffing (Run D D3)', () => {
  it('missing crafts and waiting posts become needs placed at Crew and Jobs', () => {
    const r = projectNeeds([scene('a')], input({
      staffing: { missingCrafts: ['Gaffer', 'Sound mixer'], openPosts: 2, candidates: 0 },
    }));
    const crafts = byId(r.needs, 'staffing:crafts');
    expect(crafts).toMatchObject({ domain: 'staffing', count: 2 });
    expect(crafts?.detail).toContain('Gaffer');
    expect(crafts?.place).toEqual({ kind: 'studio', tab: 'production', view: 'crew' });
    expect(byId(r.needs, 'staffing:posts')?.detail).toContain('2 open posts');
  });

  it('candidates in play quiet the posts need; no staffing input, no claim', () => {
    const withCandidates = projectNeeds([scene('a')], input({
      staffing: { missingCrafts: [], openPosts: 1, candidates: 3 },
    }));
    expect(withCandidates.needs.filter((n) => n.domain === 'staffing')).toEqual([]);
    const without = projectNeeds([scene('a')], input());
    expect(without.needs.filter((n) => n.domain === 'staffing')).toEqual([]);
  });
});
