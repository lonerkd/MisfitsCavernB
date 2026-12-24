// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STALE_MESSAGE, createQueuedFetch, loadWrites, replayWrite, type ReplayFetch } from './write-queue';

// A device clock that is wrong (BACKLOG 3.65, offline queue (5)): the guard is compared with the server's `updated_at`.
const BASE = 'https://p.supabase.co/rest/v1';
const SERVER_NOW = Date.parse('2026-01-01T12:00:00.000Z');
const HOUR = 3_600_000;
beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());

/** Online once (so the server's time is heard), then offline for one edit; the row was changed online `changed` after that. */
async function offlineEdit(deviceError: number, changed: number) {
  let online = true;
  vi.setSystemTime(SERVER_NOW + deviceError);
  const f = createQueuedFetch({
    base: async () => new Response('[]', { status: 200, headers: { date: new Date(SERVER_NOW).toUTCString() } }),
    restBase: BASE, online: () => online, userId: async () => 'u1', lock: (_n, fn) => fn(),
  });
  await f(`${BASE}/notes?select=id`, { method: 'GET' });
  online = false;
  await f(`${BASE}/notes?id=eq.n1`, { method: 'PATCH', headers: {}, body: '{"title":"mine"}' });
  const updatedAt = SERVER_NOW + changed;
  const call: ReplayFetch = async (url, method) => {
    const lte = new URL(url).searchParams.get('updated_at')?.replace('lte.', '');
    const touched = method === 'PATCH' && lte && updatedAt <= Date.parse(lte) ? [{ id: 'n1' }] : [];
    return new Response(JSON.stringify(method === 'GET' ? [{ updated_at: new Date(updatedAt).toISOString() }] : touched), { status: 200 });
  };
  return replayWrite(loadWrites('u1')[0], call);
}

describe('the stale guard on a device with a wrong clock', () => {
  it('slow by an hour: an edit made after the last online change is not refused', async () => {
    expect(await offlineEdit(-HOUR, -600_000)).toEqual({ kind: 'sent' });
  });
  it('fast by an hour: a change made online afterwards is still kept', async () => {
    expect(await offlineEdit(HOUR, 600_000)).toEqual({ kind: 'refused', message: STALE_MESSAGE });
  });
  it('a clock a few seconds out is left alone', async () => {
    await offlineEdit(5_000, -600_000);
    expect(loadWrites('u1')[0].guardAt).toBeUndefined();
  });
});
