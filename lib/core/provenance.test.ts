import { describe, expect, it } from 'vitest';
import { byTier, isBackwards, PROVENANCE_KINDS, tierOf, walkDepth, walkProvenance, type ProvenanceEntity, type ProvenanceLink, type WalkDeps } from './provenance';

describe('tierOf', () => {
  it('gives the core kinds their tiers', () => {
    expect(['spark', 'ad_reference', 'character', 'scene', 'shoot_day', 'brand_rule', 'deliverable'].map((k) => tierOf(k)))
      .toEqual(['spark', 'reference', 'concept', 'craft', 'constraint', 'constraint', 'release']);
  });
  it('reads a Library note as a concept and any other Library item as a reference', () => {
    expect(tierOf('media', { mediaKind: 'note' })).toBe('concept');
    expect(tierOf('media', { mediaKind: 'link' })).toBe('reference');
    expect(tierOf('media')).toBe('reference');
  });
  it('gives an open kind its definition’s tier, and anything unknown concept', () => {
    expect(tierOf('episode', { kindDef: { tier: 'craft' } })).toBe('craft');
    expect(tierOf('whatever')).toBe('concept');
  });
});

describe('isBackwards', () => {
  it('flags only a derived_from link to a later tier', () => {
    expect(isBackwards('derived_from', 'craft', 'release')).toBe(true);
    expect(isBackwards('derived_from', 'craft', 'spark')).toBe(false);
    expect(isBackwards('informed_by', 'spark', 'release')).toBe(false);
  });
  it('reserves exactly four link kinds', () => {
    expect(PROVENANCE_KINDS).toEqual(['derived_from', 'informed_by', 'constrained_by', 'released_as']);
  });
});

describe('walkDepth', () => {
  it('is 1 to 6, 3 by default', () => {
    expect([walkDepth(null), walkDepth('0'), walkDepth('9'), walkDepth('2'), walkDepth('x')]).toEqual([3, 1, 6, 2, 3]);
  });
});

describe('walkProvenance', () => {
  const ents: Record<string, ProvenanceEntity> = {
    sc: { id: 'sc', kind: 'scene', label: '12. INT. KITCHEN' },
    sp: { id: 'sp', kind: 'spark', label: 'A kitchen at night' },
    ref: { id: 'ref', kind: 'media', label: 'Photo board', mediaKind: 'link' },
    hid: { id: 'hid', kind: 'media', label: 'Hidden cut', mediaKind: 'video' },
    del: { id: 'del', kind: 'deliverable', label: 'Festival cut' },
    far: { id: 'far', kind: 'document', label: 'Treatment' },
  };
  const links: ProvenanceLink[] = [
    { id: 'l1', from_entity: 'sc', to_entity: 'sp', kind: 'derived_from' },
    { id: 'l2', from_entity: 'sc', to_entity: 'ref', kind: 'informed_by' },
    { id: 'l3', from_entity: 'sc', to_entity: 'hid', kind: 'informed_by' },
    { id: 'l4', from_entity: 'sc', to_entity: 'del', kind: 'derived_from' },
    { id: 'l5', from_entity: 'sp', to_entity: 'far', kind: 'derived_from' },
    { id: 'l6', from_entity: 'sc', to_entity: 'far', kind: 'about' },
  ];
  const deps = (hidden = new Set(['hid'])): WalkDeps => ({
    links: async (frontier) => links.filter((l) => frontier.includes(l.from_entity) || frontier.includes(l.to_entity)),
    entities: async (ids) => ids.map((id) => ents[id]).filter(Boolean),
    visible: async (es) => new Set(es.map((e) => e.id).filter((id) => !hidden.has(id))),
  });

  it('follows the four kinds both ways, drops hidden nodes and their edges, and ignores other links', async () => {
    const out = await walkProvenance('sp', 3, deps());
    expect(out?.nodes.map((n) => n.id).sort()).toEqual(['del', 'far', 'ref', 'sc', 'sp']);
    expect(out?.edges.find((e) => e.to === 'hid')).toBeUndefined();
    expect(out?.edges.map((e) => e.kind)).not.toContain('about');
    expect(out?.truncated).toBe(false);
  });

  it('marks a scene derived from a later release as backwards', async () => {
    const out = await walkProvenance('sc', 1, deps());
    expect(out?.edges.find((e) => e.to === 'del')).toMatchObject({ kind: 'derived_from', backwards: true });
    expect(out?.edges.find((e) => e.to === 'sp')?.backwards).toBe(false);
  });

  it('stops at the depth asked for', async () => {
    const out = await walkProvenance('ref', 1, deps());
    expect(out?.nodes.map((n) => n.id).sort()).toEqual(['ref', 'sc']);
  });

  it('is null for a root the reader may not see', async () => {
    expect(await walkProvenance('hid', 3, deps())).toBeNull();
    expect(await walkProvenance('nope', 3, deps())).toBeNull();
  });

  it('stops at two hundred nodes and says so', async () => {
    const many: ProvenanceLink[] = Array.from({ length: 250 }, (_, i) => ({ id: `m${i}`, from_entity: 'root', to_entity: `n${i}`, kind: 'informed_by' }));
    const out = await walkProvenance('root', 2, {
      links: async (f) => many.filter((l) => f.includes(l.from_entity)),
      entities: async (ids) => ids.map((id) => ({ id, kind: 'note', label: id })),
      visible: async (es) => new Set(es.map((e) => e.id)),
    });
    expect(out?.nodes).toHaveLength(200);
    expect(out?.truncated).toBe(true);
  });

  it('groups the chain by tier in order, without the root', async () => {
    const out = await walkProvenance('sc', 2, deps());
    expect(byTier(out!.nodes, 'sc').map((g) => g.label)).toEqual(['Spark', 'Reference', 'Concept', 'Release']);
  });
});
