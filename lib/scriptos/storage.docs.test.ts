// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// What each script's row says about itself (BACKLOG 4.13): never "synced" while this device holds words the server does not.
const { idb, server } = vi.hoisted(() => ({
  idb: new Map<string, any>(),
  server: { upsert: vi.fn(async (_rows?: unknown) => ({ error: null as any })) },
}));
vi.mock('idb-keyval', () => ({
  get: async (k: string) => idb.get(k),
  set: async (k: string, v: any) => { idb.set(k, structuredClone(v)); },
  del: async (k: string) => { idb.delete(k); },
  keys: async () => [...idb.keys()],
}));
vi.mock('@/lib/os', () => ({
  awaitOSUser: async () => ({ id: 'user-1' }),
  osState: () => ({ project: { active: null } }),
  SCRIPT_POINTER_PREFIX: 'mc_active_script:',
}));
vi.mock('@/lib/supabase/client', () => ({ supabase: { from: () => ({ upsert: server.upsert, select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) } }));

import { docSync, getSyncStatus, markScriptPending, markScriptSynced, refreshSyncStatus, syncPendingScripts } from './storage';

const script = (id: string, syncPending = true) => ({ id, title: 'Draft', content: 'text', createdAt: 'T0', updatedAt: 'T1', unsent: true, syncPending });
const of = (id: string) => docSync(getSyncStatus(), id);
const online = (on: boolean) => { window.dispatchEvent(new Event(on ? 'online' : 'offline')); };

beforeEach(() => {
  vi.useFakeTimers();
  idb.clear();
  server.upsert.mockReset().mockResolvedValue({ error: null });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {
  server.upsert.mockResolvedValue({ error: null });
  await syncPendingScripts();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a script’s own sync state', () => {
  it('says nothing before the device has been read', () => {
    expect(of('a')).toBeNull();
  });

  it('is synced with nothing waiting, queued with words waiting, offline without a connection', async () => {
    idb.set('script_a', script('a'));
    idb.set('script_b', script('b', false));
    await refreshSyncStatus();
    expect([of('a'), of('b')]).toEqual(['queued', 'synced']);
    online(false);
    expect([of('a'), of('b')]).toEqual(['offline', 'synced']);
    online(true);
  });

  it('is syncing while its upload is in flight, failed when refused, synced once it lands', async () => {
    idb.set('script_a', script('a'));
    let finish!: (r: { error: any }) => void;
    server.upsert.mockImplementationOnce(() => new Promise((r) => { finish = r; }));
    const pass = syncPendingScripts();
    await vi.waitFor(() => expect(server.upsert).toHaveBeenCalled());
    expect(of('a')).toBe('syncing');
    finish({ error: { message: 'down' } });
    await pass;
    expect(of('a')).toBe('failed');
    await syncPendingScripts();
    expect(of('a')).toBe('synced');
  });

  it('follows the live editor: a save that failed there, then one that landed', async () => {
    idb.set('script_a', script('a', false));
    await markScriptPending('a');
    expect(of('a')).toBe('failed');
    await markScriptSynced('a', 'text');
    expect(of('a')).toBe('synced');
  });
});
