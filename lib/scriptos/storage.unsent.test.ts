import { describe, it, expect, vi, beforeEach } from 'vitest';

const idb = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: vi.fn(async (k: string) => idb.get(k)),
  set: vi.fn(async (k: string, v: unknown) => { idb.set(k, v); }),
  del: vi.fn(async (k: string) => { idb.delete(k); }),
  keys: vi.fn(async () => [...idb.keys()]),
}));
vi.mock('@/lib/os', () => ({
  awaitOSUser: vi.fn(async () => ({ id: 'me' })),
  osState: () => ({ project: { active: null } }),
  SCRIPT_POINTER_PREFIX: 'p_',
}));
const server = vi.hoisted(() => ({
  result: { data: [] as unknown[] | null, error: null as unknown },
  upsert: vi.fn(async (_rows: unknown[]) => ({ error: null as unknown })),
  live: false,
}));
vi.mock('./cowriting', async (original) => ({ ...(await original<typeof import('./cowriting')>()), isScriptLive: () => server.live }));
vi.mock('@/lib/supabase/client', () => {
  const q = { select: () => q, order: () => q, limit: () => q, eq: () => q, single: async () => ({ error: { message: 'no such row' } }), insert: () => q, update: () => q, upsert: server.upsert, maybeSingle: async () => ({ data: null, error: null }), then: (ok: (v: unknown) => unknown) => ok(server.result) };
  return { supabase: { from: () => q } };
});

import { listScriptChoices, markScriptSynced, saveScript, syncPendingScripts } from './storage';

const local = (id: string, over: Record<string, unknown> = {}) =>
  idb.set(`script_${id}`, { id, title: id, content: '', createdAt: '', updatedAt: '2026-12-02', user_id: 'me', project_id: 'p', syncPending: true, ...over });
const ids = async (projectId?: string) => (await listScriptChoices(projectId)).map((c) => c.id);

describe('listScriptChoices online', () => {
  beforeEach(() => {
    idb.clear();
    vi.stubGlobal('navigator', { onLine: true });
    server.result = { data: [{ id: 'old', title: 'old', updated_at: '2026-12-01', format: null, project_id: 'p' }], error: null };
  });

  it('lists a script that has not reached the server yet, newest first', async () => {
    local('new');
    expect(await ids('p')).toEqual(['new', 'old']);
  });
  it('lists a loose one in the person’s own list', async () => {
    server.result = { data: [], error: null };
    local('loose', { project_id: undefined });
    expect(await ids()).toEqual(['loose']);
  });
  it('adds nothing that is someone else’s, elsewhere, already uploaded or deleted', async () => {
    local('theirs', { user_id: 'them' });
    local('elsewhere', { project_id: 'q' });
    local('uploaded', { syncPending: false });
    local('gone');
    idb.set('mc_deleted_scripts', ['gone']);
    const { keys } = await import('idb-keyval');
    expect(await keys()).toContain('script_gone');
    expect(await ids('p')).toEqual(['old']);
  });
  it('lists the server’s row once when both have it', async () => {
    local('old', { title: 'newer title here' });
    expect(await listScriptChoices('p')).toMatchObject([{ id: 'old', title: 'old' }]);
  });
  it('lists nothing when the server refuses', async () => {
    local('new');
    server.result = { data: null, error: { message: 'no' } };
    expect(await ids('p')).toEqual([]);
  });
});

describe('a script the server has never accepted', () => {
  const online = (on: boolean) => vi.stubGlobal('navigator', { onLine: on });
  const stored = (id: string) => idb.get(`script_${id}`) as { syncPending?: boolean; unsent?: boolean };
  beforeEach(() => { idb.clear(); server.upsert.mockClear(); server.live = false; });

  it('is uploaded by the queue even while the editor holds it open: the editor can only update a row', async () => {
    online(false);
    const made = (await saveScript({ title: 'Untitled' }))!;
    server.live = true;
    online(true);
    await saveScript({ id: made.id, content: 'INT. PIER - DAY' });
    expect(stored(made.id)).toMatchObject({ syncPending: true, unsent: true });
    await syncPendingScripts();
    expect(server.upsert).toHaveBeenCalledTimes(1);
    expect(stored(made.id).syncPending).toBe(false);
    expect(stored(made.id).unsent).toBeFalsy();
  });
  it('leaves an open script the server already has to the editor', async () => {
    local('open', { content: 'x' });
    server.live = true;
    await syncPendingScripts();
    expect(server.upsert).not.toHaveBeenCalled();
  });
  it('is no longer unsent once the live editor has written it', async () => {
    local('w', { content: 'x', unsent: true });
    await markScriptSynced('w', 'x');
    expect(stored('w').unsent).toBeFalsy();
  });
});
