import { describe, expect, it } from 'vitest';
import { cutForDeliverable, cutKindOf, groupCuts, lineageLabel, type CutLike } from './cuts';

const cut = (patch: Partial<CutLike> & { id: string }): CutLike =>
  ({ title: patch.id, kind: 'rough', parent_cut_id: null, deliverable_key: null, created_at: '2026-12-01', ...patch });

describe('cuts (Run D D6)', () => {
  it('groups by kind in order, unknown kinds read as rough', () => {
    const groups = groupCuts([
      cut({ id: 't', kind: 'trailer' }),
      cut({ id: 'r2', created_at: '2026-12-03' }),
      cut({ id: 'r1', created_at: '2026-12-02' }),
      cut({ id: 'x', kind: 'mystery' }),
    ]);
    expect(groups.map((g) => g.kind)).toEqual(['rough', 'trailer']);
    expect(groups[0].cuts.map((c) => c.id)).toEqual(['x', 'r1', 'r2']);
    expect(cutKindOf(null)).toBe('rough');
  });

  it('lineage names the parent on the same project only', () => {
    const parent = cut({ id: 'p', title: 'Rough v2' });
    expect(lineageLabel(cut({ id: 'c', parent_cut_id: 'p' }), [parent])).toBe('from Rough v2');
    expect(lineageLabel(cut({ id: 'c', parent_cut_id: 'gone' }), [parent])).toBeNull();
    expect(lineageLabel(cut({ id: 'c' }), [parent])).toBeNull();
  });

  it('the newest cut linked to a deliverable is its cut', () => {
    const cuts = [
      cut({ id: 'old', deliverable_key: 'trailer', created_at: '2026-12-01' }),
      cut({ id: 'new', deliverable_key: 'trailer', created_at: '2026-12-05' }),
      cut({ id: 'other', deliverable_key: 'screener' }),
    ];
    expect(cutForDeliverable(cuts, 'trailer')?.id).toBe('new');
    expect(cutForDeliverable(cuts, 'press-kit')).toBeNull();
  });
});
