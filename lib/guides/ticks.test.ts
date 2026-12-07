import { beforeEach, describe, expect, it, vi } from 'vitest';

// The project's ticks are written as a difference: only the steps ticked or unticked now, never a whole list, so two people ticking
// different steps at once do not undo each other.
const t = vi.hoisted(() => ({ upsert: vi.fn(), del: vi.fn(), delIn: vi.fn(), error: null as { message: string } | null }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => ({
      upsert: (rows: unknown, opts: unknown) => { t.upsert(table, rows, opts); return Promise.resolve({ error: t.error }); },
      delete: () => ({ eq: (_c: string, pid: string) => ({ in: (_k: string, keys: string[]) => { t.delIn(table, pid, keys); return Promise.resolve({ error: t.error }); } }) }),
    }),
  },
}));

import { saveGuideTicks } from './index';

beforeEach(() => { t.upsert.mockReset(); t.delIn.mockReset(); t.error = null; });

describe('saveGuideTicks', () => {
  it('writes only what was ticked, credited to the person', async () => {
    await saveGuideTicks('u1', 'p1', ['a'], ['a', 'b', 'c']);
    expect(t.upsert).toHaveBeenCalledWith('project_guide_ticks', [
      { project_id: 'p1', step_key: 'b', ticked_by: 'u1' }, { project_id: 'p1', step_key: 'c', ticked_by: 'u1' },
    ], { onConflict: 'project_id,step_key', ignoreDuplicates: true });
    expect(t.delIn).not.toHaveBeenCalled();
  });
  it('deletes only what was unticked', async () => {
    await saveGuideTicks('u1', 'p1', ['a', 'b'], ['a']);
    expect(t.delIn).toHaveBeenCalledWith('project_guide_ticks', 'p1', ['b']);
    expect(t.upsert).not.toHaveBeenCalled();
  });
  it('touches nothing when nothing changed', async () => {
    await saveGuideTicks('u1', 'p1', ['a'], ['a']);
    expect(t.upsert).not.toHaveBeenCalled();
    expect(t.delIn).not.toHaveBeenCalled();
  });
  it('says so when the write is refused', async () => {
    t.error = { message: 'new row violates row-level security policy' };
    await expect(saveGuideTicks('u1', 'p1', [], ['a'])).rejects.toThrow(/row-level security/);
  });
});
