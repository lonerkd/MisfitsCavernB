import { describe, it, expect } from 'vitest';
import type { ProjectNeed } from './needs';
import { PRODUCTION_LEAD_LIMIT, inProduction, productionLead } from './production-lead';

const need = (patch: Partial<ProjectNeed> & { id: string }): ProjectNeed => ({
  domain: 'scenes', label: 'Cast', detail: patch.id, capability: null, unblocks: 0, count: 1,
  place: { kind: 'studio', tab: 'production', view: 'crew' }, ...patch,
});
const owner = { capabilities: new Set<string>(), isOwner: true };

describe('productionLead', () => {
  it('offers only needs fixed in a Production view, with the view to open', () => {
    const lead = productionLead([
      need({ id: 'a', unblocks: 2, place: { kind: 'studio', tab: 'production', view: 'money' } }),
      need({ id: 'b', unblocks: 9, place: { kind: 'hub', anchor: 'brief' } }),
      need({ id: 'c', unblocks: 5, place: { kind: 'studio', tab: 'story', section: 'scenes' } }),
    ], owner);
    expect(lead.map((i) => [i.id, i.view])).toEqual([['a', 'money']]);
  });
  it('ranks by unblock value and stops at the limit', () => {
    const needs = [1, 2, 3, 4, 5].map((n) => need({ id: `n${n}`, unblocks: n }));
    const lead = productionLead(needs, owner);
    expect(lead).toHaveLength(PRODUCTION_LEAD_LIMIT);
    expect(lead[0].id).toBe('n5');
  });
  it('is quiet when nothing is actionable, dismissed, or for another role', () => {
    expect(productionLead([], owner)).toEqual([]);
    expect(productionLead([need({ id: 'x' })], owner, { dismissed: new Set(['x']) })).toEqual([]);
    expect(productionLead([need({ id: 'y', capability: 'casting.decide' })], { capabilities: new Set(), isOwner: false })).toEqual([]);
  });
  it('inProduction needs a view', () => {
    expect(inProduction(need({ id: 'z', place: { kind: 'studio', tab: 'production' } }))).toBe(false);
  });
});
