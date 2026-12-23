import { afterEach, describe, expect, it } from 'vitest';
import { applyRuleRows } from '../os/rules/live';
import { addedNeed, checkPatch } from '../os/rules/check';
import { EMPTY_SIGNALS } from '../os/progress';
import { projectNeeds, type ProjectNeedsInput } from './needs';
import { recommend } from './rank';
import { whyLine } from './why';

const patch = {
  area: 'budget', label: 'Insurance', detail: 'No documents are filed yet',
  place: { kind: 'studio', tab: 'production', view: 'paperwork' },
  done: { op: 'gt', fact: 'documents', value: 0 }, capability: 'paperwork.write',
};
const input = (documents: number, facts = true): ProjectNeedsInput => ({
  cast: new Set(), castOf: () => [], elementsByScene: new Map(), shotsByScene: new Map(), refsByScene: new Map(), dateOfDay: new Map(),
  ...(facts ? { facts: { signals: { ...EMPTY_SIGNALS, documents }, answers: {} } } : {}),
});
const found = (i: ProjectNeedsInput) => projectNeeds([], i).needs.filter((n) => n.id === 'added:added-insurance');

afterEach(() => applyRuleRows([]));

describe('a need an admin added', () => {
  it('surfaces while it is not done, where and to whom the admin said', () => {
    applyRuleRows([{ key: 'need:added-insurance', patch, off: false }]);
    const [n] = found(input(0));
    expect(n).toMatchObject({ domain: 'budget', label: 'Insurance', detail: 'No documents are filed yet', capability: 'paperwork.write', place: patch.place });
    expect(recommend([n], { capabilities: new Set(), isOwner: false }).quiet).toBe(true);
    expect(recommend([n], { capabilities: new Set(['paperwork.write']), isOwner: false }).items).toHaveLength(1);
    expect(whyLine(n, { isOwner: false })).toContain('Read from the project’s facts.');
  });
  it('is gone once done, when switched off, when it does not apply, or when the facts could not be read', () => {
    applyRuleRows([{ key: 'need:added-insurance', patch, off: false }]);
    expect(found(input(1))).toEqual([]);
    expect(found(input(0, false))).toEqual([]);
    applyRuleRows([{ key: 'need:added-insurance', patch, off: true }]);
    expect(found(input(0))).toEqual([]);
    applyRuleRows([{ key: 'need:added-insurance', patch: { ...patch, applies: { op: 'gt', fact: 'crew', value: 0 } }, off: false }]);
    expect(found(input(0))).toEqual([]);
  });
  it('is refused with a sentence when a part is missing', () => {
    for (const key of ['area', 'label', 'detail', 'place', 'done'] as const) {
      const { [key]: _gone, ...rest } = patch;
      expect(addedNeed('added-x', rest)).toMatchObject({ ok: false });
    }
    expect(addedNeed('added-x', { ...patch, area: 'guide' })).toMatchObject({ ok: false });
    expect(addedNeed('scenes.cast', patch)).toMatchObject({ ok: false });
    expect(checkPatch('need', { done: { op: 'gt', fact: 'nope', value: 0 } })).toMatchObject({ ok: false });
  });
});
