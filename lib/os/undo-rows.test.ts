import { describe, it, expect, vi, beforeEach } from 'vitest';

const { db, order } = vi.hoisted(() => ({ db: { rows: {} as Record<string, Array<Record<string, unknown>>>, fail: null as string | null, dupe: false, failInsert: null as string | null, shortRelink: 0, stillNull: true }, order: [] as string[] }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) },
    storage: { from: (bucket: string) => ({ remove: async (paths: string[]) => { order.push(`remove ${bucket}/${paths.join(',')}`); return { error: null }; } }) },
    from: (table: string) => ({
      select: () => {
        let pick = (rows: Array<Record<string, unknown>>) => rows;
        const q: any = {
          eq: (col: string, v: string) => { const prev = pick; pick = (rows) => prev(rows).filter((r) => r[col] === v); return q; },
          in: (col: string, vs: string[]) => { const prev = pick; pick = (rows) => prev(rows).filter((r) => vs.includes(String(r[col]))); return q; },
          order: () => q,
          is: () => { pick = (rows) => rows.filter(() => db.stillNull); return q; },
          then: (res: (v: unknown) => void) => res({ data: pick(db.rows[table] ?? []), error: null }),
          limit: async () => ({ data: pick(db.rows[table] ?? []), error: null }),
          range: async () => (db.fail === table ? { data: null, error: { message: 'no' } } : { data: pick(db.rows[table] ?? []), error: null }),
        };
        return q;
      },
      update: (patch: Record<string, unknown>) => {
        const q: any = {
          ids: [] as string[],
          in: (_c: string, ids: string[]) => { q.ids = ids; return q; },
          eq: (_c: string, id: string) => { q.ids = [id]; return q; },
          is: () => q,
          select: async () => { order.push(`update ${table} ${JSON.stringify(patch)} ${q.ids.join(',')}`); return { data: q.ids.slice(0, q.ids.length - db.shortRelink).map((id: string) => ({ id })), error: null }; },
          then: (res: (v: unknown) => void) => { order.push(`update ${table} ${JSON.stringify(patch)} ${q.ids.join(',')}`); res({ error: null }); },
        };
        return q;
      },
      delete: () => ({ in: async (_c: string, ids: string[]) => { order.push(`delete ${table} ${ids.join(',')}`); return { error: null }; } }),
      insert: async (rows: Array<Record<string, unknown>>) => { order.push(`${table}:${rows.length}`); inserted.push(...rows); return db.failInsert === table ? { error: { code: db.dupe ? '23505' : 'XX', message: 'dup' } } : db.dupe ? { error: { code: '23505', message: 'dup' } } : { error: null }; },
    }),
  },
}));
const inserted: Array<Record<string, unknown>> = [];
const pushed: Array<{ label: string; undo: () => Promise<void>; forget?: () => void; redo?: () => Promise<void> }> = [];
const store: Record<string, string> = {};
vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
vi.mock('@/lib/os/undo', () => ({
  pushUndo: (label: string, undo: () => Promise<void>, _o?: unknown, forget?: () => void, redo?: () => Promise<void>) => pushed.push({ label, undo, forget, redo }),
  undoOrigin: () => ({ scope: 'studio' }),
  UndoRefused: class extends Error {},
}));

import { undoableDelete, sweepHeldFiles } from './undo-rows';

beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; db.rows = { parents: [{ id: 'p1' }], kids: [{ id: 'k1', parent_id: 'p1' }, { id: 'k2', parent_id: 'p1' }] }; db.fail = null; db.dupe = false; db.failInsert = null; db.shortRelink = 0; db.stillNull = true; order.length = 0; inserted.length = 0; pushed.length = 0; });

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

  it('narrows a source by more columns, so a person\'s rows on another project are not taken along', async () => {
    db.rows = { crew: [{ id: 'r1', project_id: 'a', user_id: 'u' }], crafts: [{ project_id: 'a', user_id: 'u', craft: 'x' }, { project_id: 'b', user_id: 'u', craft: 'y' }] };
    await undoableDelete({ label: 'x', remove: async () => {}, sources: [
      { table: 'crew', column: 'id', value: 'r1' },
      { table: 'crafts', column: 'user_id', fromTable: 'crew', fromColumn: 'user_id', and: { project_id: 'a' } },
    ] });
    await pushed[0].undo();
    expect(order).toEqual(['crew:1', 'crafts:1']);
    expect(inserted.find((r) => r.craft === 'y')).toBeUndefined();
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

  it('offers no Undo when the primary row was not there to back up (already gone, or hidden by policy)', async () => {
    db.rows = { parents: [], kids: [] };
    const remove = vi.fn(async () => {});
    await undoableDelete({ label: 'x', sources, remove });
    expect(remove).toHaveBeenCalledOnce();
    expect(pushed).toHaveLength(0);
  });

  it('offers no Undo for a delete that was only queued for later', async () => {
    await undoableDelete({ label: 'x', sources, remove: async () => 'queued' });
    expect(pushed).toHaveLength(0);
  });

  it('takes the restored parent out again when a child cannot be inserted, so nothing is half back', async () => {
    await undoableDelete({ label: 'x', sources, remove: async () => {} });
    db.failInsert = 'kids';
    await expect(pushed[0].undo()).rejects.toThrow();
    expect(order).toEqual(['parents:1', 'kids:2', 'delete parents p1']);
  });

  it('fails, and takes the parent out, when a re-pointed row could not be updated', async () => {
    db.rows = { cats: [{ id: 'c1' }], spend: [{ id: 's1', line_id: 'c1' }, { id: 's2', line_id: 'c1' }] };
    await undoableDelete({ label: 'x', remove: async () => {}, sources: [{ table: 'cats', column: 'id', value: 'c1' }, { table: 'spend', column: 'line_id', value: 'c1', relink: true }] });
    db.shortRelink = 1;
    await expect(pushed[0].undo()).rejects.toThrow(/nothing was put back/);
    expect(order.at(-1)).toBe('delete cats c1');
  });
});

describe('redoing a delete (Shift+Z)', () => {
  it('re-runs the same remove and the caller\'s redoAfter, never Undo\'s after', async () => {
    const remove = vi.fn(async () => {});
    const after = vi.fn();
    const redoAfter = vi.fn();
    await undoableDelete({ label: 'Deleted it', sources, remove, after, redoAfter });
    expect(pushed[0].redo).toBeTypeOf('function');
    await pushed[0].undo();
    await pushed[0].redo!();
    expect(remove).toHaveBeenCalledTimes(2);
    expect(after).toHaveBeenCalledOnce();
    expect(redoAfter).toHaveBeenCalledOnce();
  });

  it('declares no redo when the caller does not say how the screen removes the rows again', async () => {
    await undoableDelete({ label: 'x', sources, remove: async () => {}, after: () => {} });
    expect(pushed[0].redo).toBeUndefined();
  });

  it('refuses a redo whose delete was only queued, after taking the rows off the screen', async () => {
    let queued = false;
    const redoAfter = vi.fn();
    await undoableDelete({ label: 'x', sources, remove: async () => (queued ? 'queued' : undefined), redoAfter });
    await pushed[0].undo();
    queued = true;
    await expect(pushed[0].redo!()).rejects.toThrow(/queued/);
    expect(redoAfter).toHaveBeenCalledOnce();
  });

  it('holds a stored file again on redo, so letting the entry go then still purges it', async () => {
    const file = { bucket: 'project-media', path: 'p/a.mp4', table: 'parents', id: 'p1' };
    await undoableDelete({ label: 'x', sources, remove: async () => { db.rows = {}; }, redoAfter: () => {}, file });
    await pushed[0].undo();
    expect(JSON.parse(store.mc_pending_file_purge)).toEqual([]);
    db.rows = { parents: [{ id: 'p1' }] }; // the restore, as the database would hold it
    await pushed[0].redo!();
    expect(JSON.parse(store.mc_pending_file_purge)).toHaveLength(1);
    pushed[0].forget!(); // db.rows was emptied by the redo's remove: the file goes
    await new Promise((r) => setTimeout(r, 0));
    expect(order).toContain('remove project-media/p/a.mp4');
  });
});

describe('what an insert policy will not take as it was, and what somebody changed meanwhile', () => {
  it('inserts deferred columns empty and sets them afterwards, in the restorer\'s name', async () => {
    db.rows = { cuts: [{ id: 'c1' }], notes: [{ id: 'n1', cut_id: 'c1', created_by: 'me', resolved_at: '2026-01-01T00:00:00Z', resolved_by: 'someone-else' }, { id: 'n2', cut_id: 'c1', created_by: 'me', resolved_at: null, resolved_by: null }] };
    await undoableDelete({ label: 'x', remove: async () => {}, sources: [{ table: 'cuts', column: 'id', value: 'c1' }, { table: 'notes', column: 'cut_id', fromTable: 'cuts', defer: ['resolved_at', 'resolved_by'] }] });
    await pushed[0].undo();
    expect(inserted.filter((r) => r.id === 'n1' || r.id === 'n2').map((r) => [r.resolved_at, r.resolved_by])).toEqual([[null, null], [null, null]]);
    expect(order).toContain('update notes {"resolved_at":"2026-01-01T00:00:00Z","resolved_by":"me"} n1');
    expect(order.filter((o) => o.startsWith('update notes'))).toHaveLength(1);
  });

  it('leaves alone a reference somebody pointed elsewhere meanwhile, but refuses when one that is still empty could not be set', async () => {
    db.rows = { cats: [{ id: 'c1' }], spend: [{ id: 's1', line_id: 'c1' }] };
    const src = [{ table: 'cats', column: 'id', value: 'c1' }, { table: 'spend', column: 'line_id', value: 'c1', relink: true }];
    await undoableDelete({ label: 'x', remove: async () => {}, sources: src });
    db.shortRelink = 1; db.stillNull = false; // updated 0 of 1, and that row is no longer empty: theirs
    await expect(pushed[0].undo()).resolves.toBeUndefined();
    await undoableDelete({ label: 'y', remove: async () => {}, sources: src });
    db.stillNull = true; // updated 0 of 1 and it is still empty: refused by a policy
    await expect(pushed[1].undo()).rejects.toThrow(/nothing was put back/);
  });
});

describe('restoring a row someone else made', () => {
  it('puts it back under the person undoing, since the insert policies want created_by to be the inserter', async () => {
    db.rows = { parents: [{ id: 'p1', created_by: 'someone-else' }], kids: [{ id: 'k1', parent_id: 'p1', created_by: null }, { id: 'k2', parent_id: 'p1', created_by: 'me' }, { id: 'k3', parent_id: 'p1' }] };
    await undoableDelete({ label: 'x', sources, remove: async () => {} });
    await pushed[0].undo();
    expect(inserted.map((r) => r.created_by)).toEqual(['me', 'me', 'me', undefined]);
  });
});

describe('a delete that holds a stored file', () => {
  const file = { bucket: 'project-media', path: 'p/a.mp4', table: 'parents', id: 'p1' };

  it('keeps the file while Undo is on offer, and removes it when Undo is let go of with the row still gone', async () => {
    await undoableDelete({ label: 'x', sources, remove: async () => { db.rows = {}; }, file });
    expect(order).not.toContain('remove project-media/p/a.mp4');
    pushed[0].forget!();
    await new Promise((r) => setTimeout(r, 0));
    expect(order).toContain('remove project-media/p/a.mp4');
  });

  it('does not remove the file when the row is back by then (the file is in use)', async () => {
    await undoableDelete({ label: 'x', sources, remove: async () => {}, file });
    pushed[0].forget!(); // db.rows still holds the parent: it is back
    await new Promise((r) => setTimeout(r, 0));
    expect(order).not.toContain('remove project-media/p/a.mp4');
  });

  it('keeps the file for good once Undo ran', async () => {
    await undoableDelete({ label: 'x', sources, remove: async () => {}, file });
    await pushed[0].undo();
    expect(JSON.parse(store.mc_pending_file_purge)).toEqual([]);
    expect(order).not.toContain('remove project-media/p/a.mp4');
  });

  it('removes the file at once when no Undo could be offered', async () => {
    db.rows = { parents: [], kids: [] };
    await undoableDelete({ label: 'x', sources, remove: async () => {}, file });
    expect(pushed).toHaveLength(0);
    expect(order).toContain('remove project-media/p/a.mp4');
  });

  it('sweeps a file a closed tab left behind, but not a recent one or one whose row is back', async () => {
    store.mc_pending_file_purge = JSON.stringify([
      { ...file, path: 'old-gone', id: 'gone', at: Date.now() - 3_600_000 },
      { ...file, path: 'old-back', id: 'p1', at: Date.now() - 3_600_000 },
      { ...file, path: 'recent', id: 'gone2', at: Date.now() },
    ]);
    await sweepHeldFiles();
    expect(order).toContain('remove project-media/old-gone');
    expect(order).not.toContain('remove project-media/old-back');
    expect(order).not.toContain('remove project-media/recent');
    expect(JSON.parse(store.mc_pending_file_purge).map((p: { path: string }) => p.path)).toEqual(['recent']);
  });
});
