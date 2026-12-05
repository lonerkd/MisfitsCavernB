// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { calls, state, idb } = vi.hoisted(() => ({ calls: [] as Array<[string, ...unknown[]]>, state: { rows: [] as any[] }, idb: new Map<string, unknown>() }));

vi.mock('idb-keyval', () => ({
  get: async (k: string) => (k === 'mc_deleted_scripts' ? [] : idb.get(k)), set: async (k: string, v: unknown) => { idb.set(k, v); }, del: async () => {}, keys: async () => [...idb.keys()],
}));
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

import { getScript, listScriptChoices, mayOpenLocal, rememberedScriptId, setCurrentScriptId } from './storage';

beforeEach(() => { idb.clear(); calls.length = 0; state.rows = [{ id: 'a', title: 'Feature', updated_at: '2026-12-01', format: 'film', project_id: 'p1' }]; localStorage.clear(); });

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

describe('listScriptChoices with no signal', () => {
  const copy = (id: string, extra: object) => ({ id, title: id, content: '', createdAt: '', updatedAt: `2026-12-0${id.length}`, project_id: 'p1', ...extra });
  it('lists the project’s copies this person wrote or kept on this device, never another account’s', async () => {
    idb.set('script_mine', copy('mine', { user_id: 'user-1' }));
    idb.set('script_kept', copy('kept', { user_id: 'someone', kept_by: ['someone-else', 'user-1'] }));
    idb.set('script_old', copy('old', { user_id: 'someone', kept_by: 'user-1' })); // an older copy: one id
    idb.set('script_theirs', copy('theirs', { user_id: 'someone', kept_by: 'someone' }));
    idb.set('script_other', copy('other', { user_id: 'user-1', project_id: 'p2' }));
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      const list = await listScriptChoices('p1');
      expect(list.map((c) => c.id).sort()).toEqual(['kept', 'mine', 'old']);
      expect(calls).toEqual([]); // the server is not asked
    } finally { online.mockRestore(); }
  });
});

describe('getScript with no signal', () => {
  it('opens only a copy this account may open, so a ?script= link cannot open another account’s', async () => {
    idb.set('script_theirs', { id: 'theirs', title: 't', content: 'secret', createdAt: '', updatedAt: '', user_id: 'someone', kept_by: ['someone'] });
    idb.set('script_kept', { id: 'kept', title: 'k', content: 'ok', createdAt: '', updatedAt: '', user_id: 'someone', kept_by: ['user-1'] });
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      expect(await getScript('theirs')).toBeNull();
      expect((await getScript('kept'))?.content).toBe('ok');
    } finally { online.mockRestore(); }
  });

  it('mayOpenLocal: the writer, or any keeper', () => {
    expect(mayOpenLocal({ user_id: 'a' }, 'a')).toBe(true);
    expect(mayOpenLocal({ user_id: 'a', kept_by: ['b', 'c'] }, 'c')).toBe(true);
    expect(mayOpenLocal({ user_id: 'a', kept_by: 'c' }, 'c')).toBe(true);
    expect(mayOpenLocal({ user_id: 'a', kept_by: ['b'] }, 'c')).toBe(false);
  });
});

describe('the remembered screenplay', () => {
  it('is kept per project', () => {
    setCurrentScriptId('x');
    expect(rememberedScriptId(null)).toBe('x');
    expect(rememberedScriptId('p1')).toBeNull();
  });
});
