// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { idb, server } = vi.hoisted(() => ({
  idb: new Map<string, unknown>(),
  server: { rows: [] as { id: string; title: string; content: string }[], error: null as null | { message: string }, filters: [] as string[] },
}));
vi.mock('idb-keyval', () => ({
  get: async (k: string) => idb.get(k),
  set: async (k: string, v: unknown) => { idb.set(k, v); },
  del: async (k: string) => { idb.delete(k); },
  keys: async () => [...idb.keys()],
}));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'me' }), osState: () => ({ project: { active: null } }), SCRIPT_POINTER_PREFIX: 'p:' }));
vi.mock('@/lib/supabase/client', () => {
  const q = {
    eq: (c: string, v: string) => { server.filters.push(`${c}=${v}`); return q; },
    is: (c: string) => { server.filters.push(`${c} is null`); return q; },
    order: async () => ({ data: server.error ? null : server.rows, error: server.error }),
  };
  return { supabase: { from: () => ({ select: () => q }) } };
});
import { readCompareScripts } from './storage';

const local = (id: string, over: object = {}) => idb.set(`script_${id}`, { id, title: id, content: `local ${id}`, user_id: 'me', project_id: 'p', syncPending: true, ...over });

beforeEach(() => { idb.clear(); server.rows = []; server.error = null; server.filters = []; });

describe('the scripts Compare can read', () => {
  it('takes every script of the project, whoever wrote it, and leaves out the open one', async () => {
    server.rows = [{ id: 'open', title: 'Open', content: 'a' }, { id: 'theirs', title: 'Theirs', content: 'server text' }];
    expect(await readCompareScripts('p', 'open')).toEqual([{ id: 'theirs', title: 'Theirs', content: 'server text' }]);
    expect(server.filters).toEqual(['project_id=p']);
  });
  it('prefers edits not yet synced, and adds my unsynced new scripts of this project only', async () => {
    server.rows = [{ id: 'a', title: 'A', content: 'server' }, { id: 'b', title: 'B', content: 'server b' }];
    local('a', { user_id: 'cowriter' });
    local('b', { syncPending: false });
    local('new');
    local('elsewhere', { project_id: 'q' });
    local('not-mine', { user_id: 'other' });
    const got = Object.fromEntries((await readCompareScripts('p', undefined)).map((s) => [s.id, s.content]));
    expect(got).toEqual({ a: 'local a', b: 'server b', new: 'local new' });
  });
  it('reads only my loose scripts when there is no project, and throws when the server cannot be read', async () => {
    await readCompareScripts(undefined, undefined);
    expect(server.filters).toEqual(['project_id is null', 'created_by=me']);
    server.error = { message: 'offline' };
    await expect(readCompareScripts('p', undefined)).rejects.toThrow('offline');
  });
});
