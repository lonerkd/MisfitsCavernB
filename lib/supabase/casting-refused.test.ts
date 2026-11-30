import { beforeEach, describe, expect, it, vi } from 'vitest';

// What row-level security really answers: an error on a refused insert, no rows and no error on a refused update or delete.
const db = vi.hoisted(() => ({ history: null as null | { message: string; code: string }, deleted: [] as unknown[], left: [] as unknown[] }));
vi.mock('./client', () => ({
  supabase: {
    from: (table: string) => {
      let deleting = false;
      const b: Record<string, unknown> = {
        select: () => b,
        eq: () => b,
        delete: () => { deleting = true; return b; },
        update: () => { deleting = true; return b; },
        upsert: () => ({ select: () => ({ single: () => Promise.resolve({ data: { id: 'c1' }, error: null }) }) }),
        insert: () => Promise.resolve({ error: table === 'casting_history' ? db.history : { code: '42501', message: `new row violates row-level security policy for table "${table}"` } }),
        then: (resolve: (v: unknown) => void) => resolve({ data: deleting ? db.deleted : db.left, error: null }),
      };
      return b;
    },
  },
}));

import { addCandidate, deleteCastingNote, removeCasting, setCasting, updateCandidate } from './casting';

beforeEach(() => { db.history = null; db.deleted = []; db.left = []; });
const refusedHistory = { code: '42501', message: 'new row violates row-level security policy for table "casting_history"' };

describe('a casting that saved is not reported as failed because its history was refused', () => {
  it('casting', async () => {
    db.history = refusedHistory;
    await expect(setCasting('p1', 'MAYA', 'MAYA', 'u2', 'u1')).resolves.toMatchObject({ historyRecorded: false });
  });
  it('reopening', async () => {
    db.history = refusedHistory;
    db.deleted = [{ id: 'c1' }];
    await expect(removeCasting('p1', 'MAYA', 'MAYA', 'u1')).resolves.toEqual({ historyRecorded: false });
  });
});

describe('a refused casting write is never a silent success', () => {
  it('a reopen that removed nothing while the casting is still there', async () => {
    db.left = [{ id: 'c1' }];
    await expect(removeCasting('p1', 'MAYA', 'MAYA', 'u1')).rejects.toThrow('Decide casting');
  });
  it('a note or a candidate that did not change', async () => {
    await expect(deleteCastingNote('n1')).rejects.toThrow('Nothing changed');
    await expect(updateCandidate('k1', { status: 'passed' })).rejects.toThrow('Decide casting');
  });
  it('a refused insert names the permission', async () => {
    await expect(addCandidate('p1', 'MAYA', { name: 'Ada' })).rejects.toThrow('It needs “Decide casting”');
  });
});
