// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { calls, state } = vi.hoisted(() => ({ calls: [] as Array<[string, ...unknown[]]>, state: { rows: [] as any[] } }));

vi.mock('idb-keyval', () => ({ get: async () => [], set: async () => {}, del: async () => {}, keys: async () => [] }));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'user-1' }), osState: () => ({ project: { active: null } }), SCRIPT_POINTER_PREFIX: 'mc_active_script:' }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: () => {
      const q: any = {
        select: (cols: string) => { calls.push(['select', cols]); return q; },
        order: () => q, limit: () => q,
        eq: (col: string, v: unknown) => { calls.push(['eq', col, v]); return q; },
        then: (res: (v: unknown) => void) => res({ data: state.rows, error: null }),
      };
      return q;
    },
  },
}));

import { listScriptChoices, rememberedScriptId, setCurrentScriptId } from './storage';

beforeEach(() => { calls.length = 0; state.rows = [{ id: 'a', title: 'Feature', updated_at: '2026-12-01', format: 'film', project_id: 'p1' }]; localStorage.clear(); });

describe('listScriptChoices', () => {
  it('never reads the script text, and lists a project’s screenplays by project', async () => {
    const list = await listScriptChoices('p1');
    expect(calls).toContainEqual(['select', 'id,title,updated_at,format,project_id']);
    expect(calls).toContainEqual(['eq', 'project_id', 'p1']);
    expect(list).toEqual([{ id: 'a', title: 'Feature', updatedAt: '2026-12-01', format: 'film', project_id: 'p1' }]);
  });

  it('with no project, lists the person’s own', async () => {
    await listScriptChoices();
    expect(calls).toContainEqual(['eq', 'created_by', 'user-1']);
  });
});

describe('the remembered screenplay', () => {
  it('is kept per project', () => {
    setCurrentScriptId('x');
    expect(rememberedScriptId(null)).toBe('x');
    expect(rememberedScriptId('p1')).toBeNull();
  });
});
