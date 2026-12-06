import { describe, expect, it } from 'vitest';
import { whyNeed } from './why';
import type { ProjectNeed } from './needs';

const need = (o: Partial<ProjectNeed>): ProjectNeed => ({
  id: 'scenes:cast', domain: 'scenes', rule: 'scenes.cast', label: 'Cast', detail: 'Cast MAYA, 4 scenes blocked',
  capability: 'casting.decide', unblocks: 4, count: 1, place: { kind: 'hub' }, ...o,
} as ProjectNeed);

describe('whyNeed', () => {
  it('names what the rule read, what it found and why it ranks first', () => {
    const w = whyNeed(need({}), { isOwner: false }, 'Decide casting');
    expect(w.read).toBe('the scenes and the cast list');
    expect(w.found).toBe('Cast MAYA, 4 scenes blocked');
    expect(w.rank).toContain('4 scenes');
    expect(w.audience).toContain('decide casting');
  });
  it('says a single scene in the singular', () => {
    expect(whyNeed(need({ unblocks: 1 }), { isOwner: true }).rank).toContain('1 scene,');
  });
  it('explains an owner-only need to the owner and to someone else', () => {
    const n = need({ capability: null, ownerOnly: true, unblocks: 0, rule: 'budget.approve' });
    expect(whyNeed(n, { isOwner: true }).audience).toContain('that is you');
    expect(whyNeed(n, { isOwner: false }).audience).not.toContain('you');
    expect(whyNeed(n, { isOwner: true }).rank).toContain('Nothing else');
  });
  it('copes with a need that carries no rule', () => {
    expect(whyNeed(need({ rule: undefined, capability: null }), { isOwner: false }).read).toBe('');
  });
});
