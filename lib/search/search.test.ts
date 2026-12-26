import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
const { HIT_KINDS, hitTarget, searchable, boostByPack } = await import('./search');

describe('search results', () => {
  it('open where the thing lives', () => {
    expect(hitTarget({ kind: 'project', id: 'p1', project_id: 'p1' })).toEqual({ href: '/projects/p1', needsProject: false });
    expect(hitTarget({ kind: 'script', id: 's1', project_id: 'p1' }).href).toBe('/editor?script=s1');
    expect(hitTarget({ kind: 'task', id: 't1', project_id: 'p1' }).href).toBe('/projects/p1#production');
    expect(hitTarget({ kind: 'person', id: 'u1', project_id: null }).href).toBe('/crew/u1');
    expect(hitTarget({ kind: 'location', id: 'l1', project_id: 'p1' })).toEqual({ href: '/studio?tab=production&view=locations&card=l1', needsProject: true });
    expect(hitTarget({ kind: 'scene', id: 's9', project_id: 'p1' }).href).toBe('/studio?tab=story&section=scenes&card=s9');
    expect(hitTarget({ kind: 'character', id: 'c3', project_id: 'p1' }).href).toBe('/studio?tab=story&section=characters&card=c3');
    // A library item and a document open their cards too (BACKLOG 3.56, link layer slice B).
    expect(hitTarget({ kind: 'media', id: 'm2', project_id: 'p1' }).href).toBe('/studio?tab=library&card=m2');
    expect(hitTarget({ kind: 'document', id: 'd4', project_id: 'p1' }).href).toBe('/studio?tab=production&view=paperwork&card=d4');
  });

  it('every kind has a name and a place', () => {
    for (const kind of Object.keys(HIT_KINDS) as Array<keyof typeof HIT_KINDS>) {
      expect(hitTarget({ kind, id: 'x', project_id: 'p' }).href).toMatch(/^\//);
    }
  });

  it('asks only when there is something to find', () => {
    expect(searchable('a')).toBe(false);
    expect(searchable(' . ')).toBe(false);
    expect(searchable('ab')).toBe(true);
    expect(searchable('é1')).toBe(true);
  });

  it('counts letters and digits only, in any script', () => {
    for (const q of ['', '   ', '\t\n', 'a', '7', '--', "'", '%_', '&|!:*()', '💥💥', 'a!', "o'"]) expect(searchable(q)).toBe(false);
    for (const q of ["o'b", 'a b', '1-2', '日本', 'Ж Ж', '"ab"', ' ab ', 'x'.repeat(5000)]) expect(searchable(q)).toBe(true);
  });
});

describe('searchSuite with where the person is', () => {
  it('sends the open project and board, and nothing extra when there are none', async () => {
    const { searchSuite } = await import('./search');
    const rpc = vi.fn(async () => ({ data: [], error: null }));
    await searchSuite('harbor', 20, { rpc } as never, { projectId: 'p1', board: 'Night' });
    expect(rpc).toHaveBeenLastCalledWith('search_suite', { p_query: 'harbor', p_limit: 20, p_project: 'p1', p_board: 'Night' });
    await searchSuite('harbor', 20, { rpc } as never);
    expect(rpc).toHaveBeenLastCalledWith('search_suite', { p_query: 'harbor', p_limit: 20 });
  });
  it('searches without the context when the database does not have it yet, and throws any other error', async () => {
    const { searchSuite } = await import('./search');
    const hit = { kind: 'task', id: 't', project_id: 'p1', title: 'Fog', detail: null, rank: 1 };
    const rpc = vi.fn(async (_fn: string, args: Record<string, unknown>) =>
      ('p_project' in args ? { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } } : { data: [hit], error: null }));
    expect(await searchSuite('fog', 20, { rpc } as never, { projectId: 'p1' })).toEqual([hit]);
    expect(rpc).toHaveBeenLastCalledWith('search_suite', { p_query: 'fog', p_limit: 20 });
    const refused = vi.fn(async () => ({ data: null, error: { code: '42501', message: 'permission denied' } }));
    await expect(searchSuite('fog', 20, { rpc: refused } as never, { projectId: 'p1' })).rejects.toThrow('permission denied');
    expect(refused).toHaveBeenCalledTimes(1);
  });
  it('opens a project thing on the Studio home', async () => {
    expect(hitTarget({ kind: 'item', id: 'i1', project_id: 'p1' })).toEqual({ href: '/studio?tab=overview', needsProject: true });
  });
});

describe('the by-kind boost', () => {
  const h = (kind: string, project_id: string | null) => ({ kind, project_id }) as never;
  const hits = [h('scene', 'p1'), h('item', 'p1'), h('project', 'p2'), h('job', 'p1'), h('media', 'p1')];
  const order = (r: ReadonlyArray<{ kind: string }>) => r.map((x) => x.kind).join(',');

  it('puts what the pack does not use after what it does, inside the open project only', () => {
    expect(order(boostByPack(hits, 'p1', ['core']))).toBe('item,media,project,scene,job');
  });
  it('changes nothing for a whole pack, with no project open, or when nothing is unused', () => {
    expect(order(boostByPack(hits, 'p1', ['core', 'story', 'production']))).toBe(order(hits));
    expect(order(boostByPack(hits, null, ['core']))).toBe(order(hits));
    expect(order(boostByPack([h('item', 'p1')], 'p1', ['core']))).toBe('item');
  });
});
