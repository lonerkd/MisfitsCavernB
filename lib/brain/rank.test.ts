import { describe, it, expect } from 'vitest';
import type { ReadinessScene } from '../studio/readiness';
import { projectNeeds, type ProjectNeed, type ProjectNeedsInput } from './needs';
import { canActOn, rankNeeds, recommend, type BrainViewer } from './rank';

const need = (patch: Partial<ProjectNeed> & { id: string }): ProjectNeed => ({
  domain: 'scenes',
  label: 'Cast',
  detail: patch.id,
  capability: null,
  unblocks: 0,
  count: 1,
  place: { kind: 'studio', tab: 'production', view: 'cast' },
  ...patch,
});

const viewer = (capabilities: string[] = [], isOwner = false): BrainViewer => ({
  capabilities: new Set(capabilities),
  isOwner,
});

const ids = (items: ProjectNeed[]) => items.map((n) => n.id);

describe('the one ranking', () => {
  it('a need that gates three scenes outranks one that gates one, which outranks a leaf', () => {
    const ranked = rankNeeds([
      need({ id: 'leaf', unblocks: 0 }),
      need({ id: 'gates-one', unblocks: 1 }),
      need({ id: 'gates-three', unblocks: 3 }),
    ]);
    expect(ids(ranked)).toEqual(['gates-three', 'gates-one', 'leaf']);
  });

  it('equal unblock values keep the read’s own order', () => {
    const ranked = rankNeeds([
      need({ id: 'first', unblocks: 0 }),
      need({ id: 'second', unblocks: 0 }),
      need({ id: 'third', unblocks: 2 }),
      need({ id: 'fourth', unblocks: 2 }),
    ]);
    expect(ids(ranked)).toEqual(['third', 'fourth', 'first', 'second']);
  });

  it('ranking does not mutate the read’s array', () => {
    const needs = [need({ id: 'a', unblocks: 0 }), need({ id: 'b', unblocks: 5 })];
    rankNeeds(needs);
    expect(ids(needs)).toEqual(['a', 'b']);
  });
});

describe('the decision rules — the quiet cases', () => {
  it('nothing blocked → nothing shown', () => {
    const r = recommend([], viewer(['casting.decide'], true));
    expect(r.items).toEqual([]);
    expect(r.quiet).toBe(true);
  });

  it('wrong role → not shown: a capability the viewer lacks gates the need', () => {
    const cast = need({ id: 'scenes:cast', capability: 'casting.decide', unblocks: 2 });
    const r = recommend([cast], viewer(['budget.write']));
    expect(r.items).toEqual([]);
    expect(r.quiet).toBe(true);
  });

  it('the role that holds the capability sees the need', () => {
    const cast = need({ id: 'scenes:cast', capability: 'casting.decide', unblocks: 2 });
    const r = recommend([cast], viewer(['casting.decide']));
    expect(ids(r.items)).toEqual(['scenes:cast']);
    expect(r.quiet).toBe(false);
  });

  it('a need with no capability gate is anyone’s who can shape the project', () => {
    const location = need({ id: 'scenes:location', capability: null, unblocks: 1 });
    expect(ids(recommend([location], viewer()).items)).toEqual(['scenes:location']);
  });

  it('the owner’s alone: an ownerOnly need hides from everyone else, capabilities or not', () => {
    const approve = need({ id: 'budget:approve', ownerOnly: true, capability: null });
    const everything = ['casting.decide', 'budget.write', 'paperwork.write'];
    expect(recommend([approve], viewer(everything, false)).items).toEqual([]);
    expect(ids(recommend([approve], viewer([], true)).items)).toEqual(['budget:approve']);
    expect(canActOn(approve, viewer(everything, false))).toBe(false);
    expect(canActOn(approve, viewer([], true))).toBe(true);
  });

  it('a dismissed need is never nagged twice — and dismissing everything is quiet', () => {
    const needs = [
      need({ id: 'top', unblocks: 3 }),
      need({ id: 'next', unblocks: 1 }),
    ];
    const r = recommend(needs, viewer(), { dismissed: new Set(['top']) });
    expect(ids(r.items)).toEqual(['next']);
    const all = recommend(needs, viewer(), { dismissed: new Set(['top', 'next']) });
    expect(all.items).toEqual([]);
    expect(all.quiet).toBe(true);
  });
});

describe('the decision rules — the moment', () => {
  const cast = need({ id: 'casting:ZED', capability: 'casting.decide', place: { kind: 'studio', tab: 'production', view: 'cast' } });
  const money = need({ id: 'budget:unestimated', capability: 'budget.write', place: { kind: 'studio', tab: 'production', view: 'money' } });
  const brief = need({ id: 'brief:development', place: { kind: 'hub', anchor: 'brief' } });
  const both = viewer(['casting.decide', 'budget.write']);

  it('in the tool it belongs to: only that place’s needs surface', () => {
    const r = recommend([cast, money], both, { at: { kind: 'studio', tab: 'production', view: 'cast' } });
    expect(ids(r.items)).toEqual(['casting:ZED']);
  });

  it('a need placed on a whole tab matches any view in it, and no other tab', () => {
    const r = recommend([cast, money], both, { at: { kind: 'studio', tab: 'production' } });
    expect(ids(r.items)).toEqual(['casting:ZED', 'budget:unestimated']);
    const elsewhere = recommend([cast, money], both, { at: { kind: 'studio', tab: 'story', section: 'scenes' } });
    expect(elsewhere.items).toEqual([]);
    expect(elsewhere.quiet).toBe(true);
  });

  it('the hub is a place too, matched by its anchor', () => {
    expect(ids(recommend([brief], viewer(), { at: { kind: 'hub', anchor: 'brief' } }).items)).toEqual(['brief:development']);
    expect(recommend([brief], viewer(), { at: { kind: 'hub', anchor: 'guide' } }).items).toEqual([]);
  });

  it('the next-up slot takes the top of the ranking across every place', () => {
    const r = recommend(
      [need({ id: 'budget:unestimated', capability: 'budget.write', unblocks: 0, place: { kind: 'studio', tab: 'production', view: 'money' } }),
       need({ id: 'scenes:cast', capability: 'casting.decide', unblocks: 2 })],
      both,
      { limit: 1 },
    );
    expect(ids(r.items)).toEqual(['scenes:cast']);
  });
});

describe('over the real read (B0 + B1)', () => {
  const scene = (id: string, patch: Partial<ReadinessScene> = {}): ReadinessScene => ({ id, status: 'planned', shoot_day: 1, ...patch });
  const input = (patch: Partial<ProjectNeedsInput> = {}): ProjectNeedsInput => ({
    cast: new Set(['MAYA']),
    castOf: () => ['MAYA', 'ZED'],
    elementsByScene: new Map([
      ['a', [{ name: 'Lantern', status: 'ready' as const }]],
      ['b', [{ name: 'Lantern', status: 'ready' as const }]],
    ]),
    shotsByScene: new Map([['a', 3], ['b', 2]]),
    refsByScene: new Map([['a', 1]]),
    dateOfDay: new Map([[1, '2026-10-03']]),
    budget: { lines: [{ id: 'l1', category: 'Camera', amount: null }], spend: [], hours: [], approved: false },
    ...patch,
  });

  it('the casting lead’s next-up is the unblocker; a viewer who cannot act sees nothing', () => {
    const { needs } = projectNeeds([scene('a'), scene('b')], input());
    const lead = recommend(needs, viewer(['casting.decide']));
    expect(ids(lead.items)).toEqual(['scenes:cast']);
    expect(lead.items[0].unblocks).toBe(2);

    const nobody = recommend(needs, viewer());
    expect(nobody.items).toEqual([]);
    expect(nobody.quiet).toBe(true);
  });

  it('the owner’s ranking puts the unblocker first and the approval last', () => {
    const { needs } = projectNeeds([scene('a'), scene('b')], input());
    const owner = recommend(needs, viewer(['casting.decide', 'budget.write'], true));
    expect(ids(owner.items)).toEqual(['scenes:cast', 'budget:unestimated', 'budget:approve']);
  });

  it('a clear project recommends nothing to anyone', () => {
    const { needs, clear } = projectNeeds([scene('a')], input({
      castOf: () => ['MAYA'],
      elementsByScene: new Map([['a', [{ name: 'Lantern', status: 'ready' as const }]]]),
      budget: undefined,
    }));
    expect(clear).toBe(true);
    const r = recommend(needs, viewer(['casting.decide'], true));
    expect(r.items).toEqual([]);
    expect(r.quiet).toBe(true);
  });
});

describe('the guidance gate (WF-1)', () => {
  const needs = [
    need({ id: 'brief:logline', domain: 'brief' }),
    need({ id: 'guide:step-1', domain: 'guide' }),
    need({ id: 'scenes:cast', domain: 'scenes' }),
  ];

  it('with no guidance state resolved, brief and guide needs surface as always', () => {
    expect(ids(recommend(needs, viewer()).items)).toEqual(['brief:logline', 'guide:step-1', 'scenes:cast']);
    expect(ids(recommend(needs, viewer(), { guidance: null }).items)).toEqual(['brief:logline', 'guide:step-1', 'scenes:cast']);
  });

  it('while guidance may not push — off or muted — brief and guide needs stay out, the rest untouched', () => {
    const off = { off: true, projectOff: false, muted: false };
    const muted = { off: false, projectOff: false, muted: true };
    expect(ids(recommend(needs, viewer(), { guidance: off }).items)).toEqual(['scenes:cast']);
    expect(ids(recommend(needs, viewer(), { guidance: muted }).items)).toEqual(['scenes:cast']);
  });

  it('guidance on keeps them', () => {
    const on = { off: false, projectOff: false, muted: false };
    expect(ids(recommend(needs, viewer(), { guidance: on }).items)).toEqual(['brief:logline', 'guide:step-1', 'scenes:cast']);
  });
});


describe('stage-weighted ranking (Run D D7)', () => {
  it('among equals, the stage’s own domains rank first; unblocks still wins outright', () => {
    const needs = [
      need({ id: 'budget:x', domain: 'budget', unblocks: 0 }),
      need({ id: 'scenes:x', domain: 'scenes', unblocks: 0 }),
      need({ id: 'guide:x', domain: 'guide', unblocks: 5 }),
    ];
    expect(ids(rankNeeds(needs, 'writing'))).toEqual(['guide:x', 'scenes:x', 'budget:x']);
    expect(ids(rankNeeds(needs, 'selling'))).toEqual(['guide:x', 'budget:x', 'scenes:x']);
    expect(ids(rankNeeds(needs))).toEqual(['guide:x', 'budget:x', 'scenes:x']);
  });
});
