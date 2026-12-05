import { describe, it, expect, vi, beforeEach } from 'vitest';

const { db, order } = vi.hoisted(() => ({ db: { rows: {} as Record<string, Array<Record<string, unknown>>>, fail: null as string | null, dupe: false }, order: [] as string[] }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: async (col: string, v: string) => (db.fail === table ? { data: null, error: { message: 'no' } } : { data: (db.rows[table] ?? []).filter((r) => r[col] === v), error: null }),
        in: async (col: string, vs: string[]) => ({ data: (db.rows[table] ?? []).filter((r) => vs.includes(String(r[col]))), error: null }),
      }),
      update: (patch: Record<string, unknown>) => ({ in: async (_c: string, ids: string[]) => { order.push(`update ${table} ${JSON.stringify(patch)} ${ids.join(',')}`); return { error: null }; } }),
      insert: async (rows: Array<Record<string, unknown>>) => { order.push(`${table}:${rows.length}`); return db.dupe ? { error: { code: '23505', message: 'dup' } } : { error: null }; },
    }),
  },
}));
const pushed: Array<{ label: string; undo: () => Promise<void> }> = [];
vi.mock('@/lib/os/undo', () => ({
  pushUndo: (label: string, undo: () => Promise<void>) => pushed.push({ label, undo }),
  undoOrigin: () => ({ scope: 'studio' }),
  UndoRefused: class extends Error {},
}));

import { undoableDelete } from './undo-rows';

beforeEach(() => { db.rows = { parents: [{ id: 'p1' }], kids: [{ id: 'k1', parent_id: 'p1' }, { id: 'k2', parent_id: 'p1' }] }; db.fail = null; db.dupe = false; order.length = 0; pushed.length = 0; });

const sources = [{ table: 'parents', column: 'id', value: 'p1' }, { table: 'kids', column: 'parent_id', value: 'p1' }];

describe('undoableDelete', () => {
  it('captures the row and its children before it deletes, and Undo inserts the parent first', async () => {
    const remove = vi.fn(async () => { db.rows = {}; });
    const after = vi.fn();
    await undoableDelete({ label: 'Deleted it', sources, remove, after });
    expect(remove).toHaveBeenCalledOnce();
    expect(pushed).toHaveLength(1);
    await pushed[0].undo();
    expect(order).toEqual(['parents:1', 'kids:2']);
    expect(after).toHaveBeenCalledOnce();
  });

  it('follows a grandchild by the ids already captured, and re-points a nulled reference', async () => {
    db.rows = { cats: [{ id: 'c1' }], els: [{ id: 'e1', category_id: 'c1' }], links: [{ id: 'l1', element_id: 'e1' }], spend: [{ id: 's1', line_id: 'c1' }] };
    await undoableDelete({ label: 'x', remove: async () => {}, sources: [
      { table: 'cats', column: 'id', value: 'c1' },
      { table: 'els', column: 'category_id', value: 'c1' },
      { table: 'links', column: 'element_id', fromTable: 'els' },
      { table: 'spend', column: 'line_id', value: 'c1', relink: true },
    ] });
    await pushed[0].undo();
    expect(order).toEqual(['cats:1', 'els:1', 'links:1', 'update spend {"line_id":"c1"} s1']);
  });

  it('still deletes, but pushes no Undo, when the rows cannot be read', async () => {
    db.fail = 'kids';
    const remove = vi.fn(async () => {});
    await undoableDelete({ label: 'x', sources, remove });
    expect(remove).toHaveBeenCalledOnce();
    expect(pushed).toHaveLength(0);
  });

  it('pushes nothing when the delete itself fails', async () => {
    await expect(undoableDelete({ label: 'x', sources, remove: async () => { throw new Error('refused'); } })).rejects.toThrow('refused');
    expect(pushed).toHaveLength(0);
  });

  it('refuses, rather than duplicating, when the rows are already back', async () => {
    db.dupe = true;
    await undoableDelete({ label: 'x', sources, remove: async () => {} });
    await expect(pushed[0].undo()).rejects.toThrow(/already back/);
  });
});
