import { describe, expect, it, vi } from 'vitest';
import { useFake } from '@/tests/unit-support/fakeSupabase';

vi.mock('./client', async () => ({ supabase: (await import('@/tests/unit-support/fakeSupabase')).supabaseProxy }));

import { clearBrainDecision, listMyBrainDecisions, recordBrainDecision } from './brain-decisions';

const boom = { message: 'nope' };

describe('listMyBrainDecisions', () => {
  it('reads my decisions on the project, oldest first', async () => {
    const f = useFake({
      brain_decisions: {
        data: [
          { need_id: 'scenes:cast', decision: 'dismissed', reason: 'Next week', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' },
          { need_id: 'budget:approve', decision: 'deferred', reason: null, created_at: '2026-12-02T00:00:00Z', updated_at: '2026-12-02T00:00:00Z' },
        ],
      },
    });
    const rows = await listMyBrainDecisions('p1', 'me');
    expect(rows).toHaveLength(2);
    expect(rows[0].need_id).toBe('scenes:cast');
    expect(f.argsOf('brain_decisions', 'eq')).toEqual([['project_id', 'p1'], ['user_id', 'me']]);
    expect(f.argsOf('brain_decisions', 'order')).toEqual([['created_at']]);
  });

  it('an empty log reads as no decisions', async () => {
    useFake({ brain_decisions: { data: [] } });
    await expect(listMyBrainDecisions('p1', 'me')).resolves.toEqual([]);
  });

  it('throws when the read fails — a failed load is never dressed as an empty memory', async () => {
    useFake({ brain_decisions: { error: boom } });
    await expect(listMyBrainDecisions('p1', 'me')).rejects.toBe(boom);
  });
});

describe('recordBrainDecision', () => {
  it('upserts my call on the (project, need, person) key, so re-deciding replaces it', async () => {
    const f = useFake({ brain_decisions: { data: null } });
    await recordBrainDecision('p1', 'scenes:cast', 'me', 'dismissed', 'Next week');
    expect(f.argsOf('brain_decisions', 'upsert')).toEqual([
      [{ project_id: 'p1', need_id: 'scenes:cast', user_id: 'me', decision: 'dismissed', reason: 'Next week' }, { onConflict: 'project_id,need_id,user_id' }],
    ]);
  });

  it('a decision without a reason stores none', async () => {
    const f = useFake({ brain_decisions: { data: null } });
    await recordBrainDecision('p1', 'budget:approve', 'me', 'deferred');
    expect(f.argsOf('brain_decisions', 'upsert')[0][0]).toMatchObject({ decision: 'deferred', reason: null });
  });

  it('throws when the write fails', async () => {
    useFake({ brain_decisions: { error: boom } });
    await expect(recordBrainDecision('p1', 'scenes:cast', 'me', 'dismissed')).rejects.toBe(boom);
  });
});

describe('clearBrainDecision', () => {
  it('deletes only my row for that need — the undo', async () => {
    const f = useFake({ brain_decisions: { data: null } });
    await clearBrainDecision('p1', 'scenes:cast', 'me');
    expect(f.argsOf('brain_decisions', 'eq')).toEqual([['project_id', 'p1'], ['need_id', 'scenes:cast'], ['user_id', 'me']]);
  });

  it('throws when the delete fails', async () => {
    useFake({ brain_decisions: { error: boom } });
    await expect(clearBrainDecision('p1', 'scenes:cast', 'me')).rejects.toBe(boom);
  });
});
