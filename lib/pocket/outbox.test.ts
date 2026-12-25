import { afterEach, describe, expect, it, vi } from 'vitest';

const studio = vi.hoisted(() => ({ addNote: vi.fn() }));
vi.mock('@/lib/studio', () => ({ studio }));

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
    rows.set('c1', note('c1')); rows.set('c2', note('c2'));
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
    expect(other).toMatchObject({ sent: [], waiting: 0 });
    expect((await flush('ana')).sent).toEqual(['mine']);
  });
});
