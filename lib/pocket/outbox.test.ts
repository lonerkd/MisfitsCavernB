import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const studio = vi.hoisted(() => ({ addNote: vi.fn() }));
vi.mock('@/lib/studio', () => ({ studio }));
const intake = vi.hoisted(() => ({ listMyIntakeKeys: vi.fn(), addIntake: vi.fn() }));
vi.mock('@/lib/supabase/intake', () => intake);

// A stand-in for the one IndexedDB store the outbox uses. `broken` makes every open fail.
const rows = new Map<string, Record<string, unknown>>();
let broken = false;
const request = (result: unknown) => ({ result });
const store = {
  getAll: () => request([...rows.values()]),
  get: (id: string) => request(rows.get(id)),
  put: (c: { id: string }) => { rows.set(c.id, c as never); return request(c.id); },
  delete: (id: string) => { rows.delete(id); return request(undefined); },
};
vi.stubGlobal('indexedDB', {
  open: () => {
    const req: Record<string, unknown> = { result: { close() {}, transaction: () => { const t: Record<string, unknown> = { objectStore: () => store }; setTimeout(() => (t.oncomplete as () => void)(), 0); return t; } }, error: new Error('storage is gone') };
    setTimeout(() => (req[broken ? 'onerror' : 'onsuccess'] as () => void)(), 0);
    return req;
  },
});
vi.stubGlobal('window', { dispatchEvent: () => true });
vi.stubGlobal('navigator', { onLine: true });

import { capture, discard, flush } from './outbox';

const note = (id: string) => ({ id, kind: 'note' as const, projectId: 'p', text: id, createdAt: `2026-12-24T00:00:0${id.slice(1)}Z` });
beforeEach(() => { intake.listMyIntakeKeys.mockResolvedValue([]); intake.addIntake.mockResolvedValue({ added: [], repeats: [], tooLong: [] }); });
afterEach(() => { rows.clear(); broken = false; vi.resetAllMocks(); });

describe('discarding a capture', () => {
  it('says it is being sent, and leaves it, while its upload runs', async () => {
    let done!: () => void;
    studio.addNote.mockReturnValue(new Promise<void>((r) => { done = r; }));
    const run = capture(note('c1') as never, 'u');
    await vi.waitFor(() => expect(studio.addNote).toHaveBeenCalled());
    expect(await discard('c1')).toBe('sending');
    done();
    await run;
  });
  it('a queued one discarded before its turn is never sent', async () => {
    let done!: () => void;
    studio.addNote.mockReturnValueOnce(new Promise<void>((r) => { done = r; }));
    rows.set('c1', note('c1')); rows.set('c2', note('k2'));
    const run = flush('u');
    await vi.waitFor(() => expect(studio.addNote).toHaveBeenCalled());
    expect(await discard('c2')).toBe('removed');
    done();
    await run;
    expect(studio.addNote).toHaveBeenCalledTimes(1);
  });
  it('one already gone says so', async () => {
    expect(await discard('c9')).toBe('gone');
  });
  it('storage that cannot be read is an error, not "already sent"', async () => {
    broken = true;
    await expect(discard('c3')).rejects.toThrow('storage is gone');
  });
});

describe('a shared phone', () => {
  it('never sends one person’s waiting capture as someone else, and keeps it for its owner', async () => {
    studio.addNote.mockReset().mockRejectedValueOnce(new Error('Failed to fetch'));
    await capture(note('mine') as never, 'ana'); // no signal: it waits
    studio.addNote.mockReset().mockResolvedValue(undefined);
    const other = await flush('ben');
    expect(studio.addNote).not.toHaveBeenCalled();
    expect(other).toMatchObject({ sent: [], repeats: [], waiting: 0 });
    expect((await flush('ana')).sent).toEqual(['mine']);
  });
});

describe('kept once (3.87)', () => {
  it('a note already kept is not added to the library again, and says so', async () => {
    const { intakeKey } = await import('@/lib/intake/keys');
    intake.listMyIntakeKeys.mockResolvedValue([(await intakeKey('k1'))!.key]);
    const r = await capture(note('k1') as never, 'u');
    expect(studio.addNote).not.toHaveBeenCalled();
    expect(r).toMatchObject({ sent: ['k1'], repeats: ['k1'], waiting: 0 });
  });
  it('a new note is added, then its key is kept', async () => {
    const r = await capture(note('k2') as never, 'u');
    expect(studio.addNote).toHaveBeenCalledTimes(1);
    expect(intake.addIntake).toHaveBeenCalledWith('p', 'u', ['k2'], 'capture');
    expect(r.repeats).toEqual([]);
  });
  it('a failed library write keeps no key, so its retry is not a repeat', async () => {
    studio.addNote.mockRejectedValueOnce(new Error('rls'));
    const r = await capture(note('k3') as never, 'u');
    expect(intake.addIntake).not.toHaveBeenCalled();
    expect(r.failed).toHaveLength(1);
  });
  it('a failure to keep the key does not undo or retry the add', async () => {
    intake.addIntake.mockRejectedValueOnce(new Error('boom'));
    const r = await capture(note('k4') as never, 'u');
    expect(r.sent).toEqual(['k4']);
    expect(studio.addNote).toHaveBeenCalledTimes(1);
  });
  it('no signal on the key check leaves it waiting', async () => {
    intake.listMyIntakeKeys.mockRejectedValueOnce(new Error('Failed to fetch'));
    const r = await capture(note('k5') as never, 'u');
    expect(r.offline).toBe(true);
    expect(studio.addNote).not.toHaveBeenCalled();
  });
});

describe('large files on a slow or saving connection (4.13)', () => {
  const big = { id: 'big', kind: 'file' as const, projectId: 'p', name: 'take.webm', type: 'audio/webm', blob: { size: 5_000_000 }, createdAt: '2026-12-24T00:00:01Z', userId: 'ana' };
  it('the app sending on its own leaves a large file and still sends a note', async () => {
    vi.stubGlobal('navigator', { onLine: true, connection: { saveData: true } });
    studio.addNote.mockResolvedValue(undefined);
    rows.set('big', big as never);
    rows.set('n1', { ...note('n1'), userId: 'ana' } as never);
    const run = await flush('ana', false, true);
    expect(run.sent).toEqual(['n1']);
    expect(rows.get('big')).toEqual(big); // untouched: not sent, not marked failed
    vi.stubGlobal('navigator', { onLine: true });
  });
});
