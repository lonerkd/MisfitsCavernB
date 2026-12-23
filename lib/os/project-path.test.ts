import { describe, expect, it } from 'vitest';
import { projectNeeds } from '@/lib/brain/needs';
import { applyRuleRows } from './rules/live';
import { computeProgress, toSignals } from './progress';
import { NEED_TITLES, NO_PROJECT_PATH, setPathSkip, toProjectPath, withProjectPath } from './project-path';
import { NEED_READERS } from './rules/needs';

const signals = toSignals({ project_type: 'Film', status: 'development' })!;

describe('a project’s path switches', () => {
  it('reads only well-formed ids, once', () => {
    expect(toProjectPath({ skip_milestones: ['script', 'script', 4, 'NOT OK'], skip_needs: 'x' })).toEqual({ skip_milestones: ['script'], skip_needs: [] });
    expect(toProjectPath(null)).toEqual(NO_PROJECT_PATH);
  });
  it('turns one on and off', () => {
    const off = setPathSkip(NO_PROJECT_PATH, 'skip_needs', 'brief.open', true);
    expect(off.skip_needs).toEqual(['brief.open']);
    expect(setPathSkip(off, 'skip_needs', 'brief.open', false).skip_needs).toEqual([]);
  });
  it('takes a skipped milestone out of that project’s path, and leaves others alone', () => {
    const all = computeProgress(signals);
    const first = all.current.milestones[0].id;
    const format = withProjectPath(signals.format, { skip_milestones: [first], skip_needs: [] });
    const mine = computeProgress({ ...signals, format });
    expect(mine.totals.total).toBe(all.totals.total - 1);
    expect(mine.current.milestones.map((m) => m.id)).not.toContain(first);
    expect(computeProgress(signals).totals.total).toBe(all.totals.total);
  });
  it('drops a skipped shipped need and a skipped added need', () => {
    applyRuleRows([{ key: 'need:added-insurance', off: false, patch: { area: 'paperwork', label: 'Insurance', detail: 'None filed', place: { kind: 'hub' }, done: { op: 'gt', fact: 'documents', value: 0 } } }]);
    const input = {
      elementsByScene: new Map(), shotsByScene: new Map(), refsByScene: new Map(), dateOfDay: new Map(),
      facts: { signals, answers: {} }, units: [{ kind: 'episode', plural: 'Episodes', open: 2, total: 2, next: { unit: 'Episode 1', field: 'a title' } }],
    } as never;
    try {
      const before = projectNeeds([], input).needs.map((n) => n.id);
      expect(before).toContain('added:added-insurance');
      const unit = projectNeeds([], input).needs.find((n) => n.rule === 'units.answers');
      expect(unit).toBeDefined();
      const after = projectNeeds([], { ...(input as object), skip: ['added-insurance', 'units.answers'] } as never).needs;
      expect(after.map((n) => n.id)).not.toContain('added:added-insurance');
      expect(after.some((n) => n.rule === 'units.answers')).toBe(false);
    } finally { applyRuleRows([]); }
  });
  it('names every shipped need', () => {
    expect(Object.keys(NEED_TITLES).sort()).toEqual([...NEED_READERS].sort());
  });
});
