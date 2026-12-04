import { describe, it, expect } from 'vitest';
import type { ProjectNeed } from './needs';
import type { BrainViewer } from './rank';
import { brainControls, ISLAND_BRAIN_LIMIT } from './island';

const need = (patch: Partial<ProjectNeed> & { id: string }): ProjectNeed => ({
  domain: 'scenes',
  label: 'Cast',
  detail: patch.id,
  capability: null,
  unblocks: 0,
  count: 1,
  place: { kind: 'studio', tab: 'production', view: 'crew' },
  ...patch,
});

const viewer = (capabilities: string[] = [], isOwner = false): BrainViewer => ({
  capabilities: new Set(capabilities),
  isOwner,
});

const ids = (controls: ReturnType<typeof brainControls>) => controls.map((c) => c.id);

describe('the island’s brain controls (B2)', () => {
  it('the right role sees the control: a casting need surfaces for whoever can decide casting', () => {
    const cast = need({ id: 'scenes:cast', detail: 'Cast MARA — 3 scenes blocked', capability: 'casting.decide', unblocks: 3 });
    const controls = brainControls([cast], viewer(['casting.decide']));
    expect(controls).toHaveLength(1);
    expect(controls[0].id).toBe('need:scenes:cast');
    expect(controls[0].label).toBe('Cast MARA — 3 scenes blocked');
    expect(controls[0].place).toEqual({ kind: 'studio', tab: 'production', view: 'crew' });
    expect(controls[0].need).toBe(cast);
  });

  it('the wrong role does not: without the capability the control never appears', () => {
    const cast = need({ id: 'scenes:cast', capability: 'casting.decide', unblocks: 3 });
    expect(brainControls([cast], viewer(['budget.write']))).toEqual([]);
    expect(brainControls([cast], viewer([]))).toEqual([]);
  });

  it('a need with no capability gate is anyone’s who can shape the project', () => {
    const shots = need({ id: 'scenes:shots', capability: null, unblocks: 1, place: { kind: 'studio', tab: 'scenes' } });
    expect(ids(brainControls([shots], viewer([])))).toEqual(['need:scenes:shots']);
  });

  it('the owner’s own need surfaces only for the owner — holding the budget pen is not enough', () => {
    const approve = need({ id: 'budget:approve', domain: 'budget', label: 'Budget', capability: null, ownerOnly: true, place: { kind: 'studio', tab: 'production', view: 'money' } });
    expect(ids(brainControls([approve], viewer([], true)))).toEqual(['need:budget:approve']);
    expect(brainControls([approve], viewer(['budget.write'], false))).toEqual([]);
  });

  it('quiet when nothing is actionable: an empty read, and a read the viewer cannot act on', () => {
    expect(brainControls([], viewer(['casting.decide'], true))).toEqual([]);
    const gated = [
      need({ id: 'scenes:cast', capability: 'casting.decide', unblocks: 2 }),
      need({ id: 'budget:approve', capability: null, ownerOnly: true }),
    ];
    expect(brainControls(gated, viewer(['paperwork.write'], false))).toEqual([]);
  });

  it('a dismissed need is never surfaced again', () => {
    const shots = need({ id: 'scenes:shots', capability: null, unblocks: 1 });
    expect(brainControls([shots], viewer([]), { dismissed: new Set(['scenes:shots']) })).toEqual([]);
  });

  it('the controls come in the ranking’s order — what unblocks the most leads', () => {
    const controls = brainControls([
      need({ id: 'leaf', unblocks: 0 }),
      need({ id: 'gates-three', unblocks: 3 }),
      need({ id: 'gates-one', unblocks: 1 }),
    ], viewer([]), { limit: 3 });
    expect(ids(controls)).toEqual(['need:gates-three', 'need:gates-one', 'need:leaf']);
  });

  it(`the deck carries at most ${ISLAND_BRAIN_LIMIT} controls by default, and an explicit limit wins`, () => {
    const needs = [
      need({ id: 'a', unblocks: 3 }),
      need({ id: 'b', unblocks: 2 }),
      need({ id: 'c', unblocks: 1 }),
    ];
    expect(ids(brainControls(needs, viewer([])))).toEqual(['need:a', 'need:b']);
    expect(ids(brainControls(needs, viewer([]), { limit: 3 }))).toEqual(['need:a', 'need:b', 'need:c']);
    expect(brainControls(needs, viewer([]), { limit: 0 })).toEqual([]);
  });

  it('the surface’s own gate applies before the limit, so a filtered-out need never eats a slot', () => {
    const onScenes = { kind: 'studio', tab: 'scenes' } as const;
    const needs = [
      need({ id: 'hidden', unblocks: 9, place: { kind: 'studio', tab: 'pitch' } }),
      need({ id: 'shown-b', unblocks: 5, place: onScenes }),
      need({ id: 'shown-c', unblocks: 1, place: onScenes }),
    ];
    const controls = brainControls(needs, viewer([]), { where: (n) => n.place.kind === 'studio' && n.place.tab !== 'pitch' });
    expect(ids(controls)).toEqual(['need:shown-b', 'need:shown-c']);
  });
});
