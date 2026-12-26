import { describe, expect, it } from 'vitest';
import { applyOverlay, changedSince, draftCount, type StagedChange } from './overlay';

const rows = [
  { id: 'a', label: 'Lantern', updated_at: '2026-12-20T10:00:00Z' },
  { id: 'b', label: 'Rope', updated_at: '2026-12-26T10:00:00Z' },
];
const ch = (over: Partial<StagedChange>): StagedChange => ({ table: 'project_items', row_id: 'a', op: 'update', patch: {}, updated_at: '2026-12-21T10:00:00Z', ...over });

describe('applyOverlay', () => {
  it('applies an update’s patch and marks the row changed', () => {
    const out = applyOverlay(rows, [ch({ patch: { label: 'Oil lantern' } })], 'project_items');
    expect(out[0]).toMatchObject({ id: 'a', label: 'Oil lantern', draft: 'changed', changedSince: false });
    expect(rows[0].label).toBe('Lantern');
  });
  it('adds an insert at the end, marked new', () => {
    const out = applyOverlay(rows, [ch({ row_id: 'c', op: 'insert', patch: { label: 'Map' } })], 'project_items');
    expect(out[2]).toEqual({ id: 'c', label: 'Map', draft: 'new' });
  });
  it('marks a delete and keeps the row', () => {
    expect(applyOverlay(rows, [ch({ row_id: 'b', op: 'delete', updated_at: '2026-12-27T00:00:00Z' })], 'project_items')[1]).toMatchObject({ id: 'b', draft: 'removed' });
  });
  it('shows a folded change’s latest patch', () => {
    const out = applyOverlay(rows, [ch({ patch: { label: 'Second' }, updated_at: '2026-12-22T00:00:00Z' }), ch({ patch: { label: 'First' } })], 'project_items');
    expect(out[0].label).toBe('Second');
  });
  it('says when the live row changed after the change was staged', () => {
    const out = applyOverlay(rows, [ch({ row_id: 'b', patch: { label: 'Cord' } })], 'project_items');
    expect(out[1].changedSince).toBe(true);
    expect(changedSince({ updated_at: null }, { updated_at: '2026-12-21T00:00:00Z' })).toBe(false);
  });
  it('ignores other tables, and counts one change per row', () => {
    expect(applyOverlay(rows, [ch({ table: 'boards' })], 'project_items')).toEqual(rows);
    expect(draftCount([ch({}), ch({ updated_at: '2026-12-22T00:00:00Z' }), ch({ row_id: 'c', op: 'insert' })])).toBe(2);
  });
});
