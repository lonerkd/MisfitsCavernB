import { describe, it, expect, vi, beforeEach } from 'vitest';

const { inserts } = vi.hoisted(() => ({ inserts: [] as Array<{ table: string; row: Record<string, unknown> }> }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => {
        inserts.push({ table, row });
        const res = { data: row, error: null };
        return Object.assign(Promise.resolve(res), { select: () => Object.assign(Promise.resolve(res), { single: async () => res }) });
      },
    }),
  },
}));

import { restoreTask } from './project-hub';
import { restoreCandidate } from './casting';
import { restoreProjectBeat } from './studio';

beforeEach(() => { inserts.length = 0; });

describe('Undo puts a deleted row back under its own id', () => {
  it('a task', async () => {
    await restoreTask('p1', { id: 't1', title: 'Book the van', completed: true, assigned_to: 'u1', due_date: '2026-12-10' });
    expect(inserts[0]).toMatchObject({ table: 'project_tasks', row: { id: 't1', project_id: 'p1', title: 'Book the van', completed: true, assigned_to: 'u1' } });
  });

  it('a casting candidate, keeping its status and character', async () => {
    await restoreCandidate('p1', 'maya', { id: 'c1', name: 'Ana', status: 'shortlisted', reel_url: null, note: 'great', user_id: null, character_id: '11111111-1111-4111-8111-111111111111' } as never, 'u1');
    expect(inserts[0]).toMatchObject({ table: 'casting_candidates', row: { id: 'c1', character_name: 'MAYA', name: 'Ana', status: 'shortlisted', note: 'great', character_id: '11111111-1111-4111-8111-111111111111' } });
  });

  it('a beat', async () => {
    await restoreProjectBeat({ id: 'b1', project_id: 'p1', title: 'The match goes out', content: '', order_index: 2 });
    expect(inserts[0]).toMatchObject({ table: 'project_beats', row: { id: 'b1', project_id: 'p1', order_index: 2 } });
  });
});
