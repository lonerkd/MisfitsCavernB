'use client';

// The outbox: every capture is written here (IndexedDB, this device) before
// it's sent, and removed once the library has it. No signal on set means it
// waits; the connection coming back, the app coming to the front, or the next
// capture sends it. Blobs are stored as they are, so a clip or a memo survives
// the phone locking or the tab closing.

import { studio } from '@/lib/studio';
import { isOffline, ownedBy, sendOrder, type Capture } from './capture';
import { addIntake, listMyIntakeKeys } from '@/lib/supabase/intake';
import { intakeKey } from '@/lib/intake/keys';

const DB = 'mc-pocket';
const STORE = 'outbox';
export const OUTBOX_EVENT = 'mc:outbox';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const req = run(t.objectStore(STORE));
      t.oncomplete = () => resolve(req.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  } finally { db.close(); }
}

export const listOutbox = (): Promise<Capture[]> => tx('readonly', (s) => s.getAll() as IDBRequest<Capture[]>).catch(() => []);
const put = (c: Capture) => tx('readwrite', (s) => s.put(c));
const remove = (id: string) => tx('readwrite', (s) => s.delete(id));
const has = async (id: string) => !!(await tx('readonly', (s) => s.get(id) as IDBRequest<Capture | undefined>));

// An upload cannot be called back, and `flush` walks a list read before anything was discarded: these two keep them honest.
let inFlight: string | null = null;
const dropped = new Set<string>();

async function announce() {
  const waiting = await listOutbox();
  window.dispatchEvent(new CustomEvent(OUTBOX_EVENT, { detail: waiting }));
  return waiting;
}

/** Keep a capture on this device, then try to send everything waiting. */
export async function capture(c: Capture, userId: string): Promise<FlushResult> {
  await put({ ...c, userId });
  await announce();
  return flush(userId);
}

/**
 * A note or link is kept once per person per project (BACKLOG 3.87): one already kept is not added to the
 * library again. The library item goes in first and the key after it, so a failed library write never leaves
 * a key behind that would hide the capture on its retry. Returns true when it was a repeat.
 */
async function sendOnce(c: Capture & { kind: 'note' | 'link' }, userId: string): Promise<boolean> {
  const raw = c.kind === 'note' ? c.text : c.url;
  const entry = await intakeKey(raw);
  if (entry && (await listMyIntakeKeys(c.projectId, userId)).includes(entry.key)) return true;
  if (c.kind === 'note') await studio.addNote(c.projectId, userId, { title: c.title ?? undefined, text: c.text });
  else await studio.addLink(c.projectId, userId, { url: c.url });
  // The item is in; failing to note its key only costs the dedupe next time, and must not retry the add.
  try { await addIntake(c.projectId, userId, [raw]); } catch { /* the library has it */ }
  return false;
}

async function send(c: Capture, userId: string): Promise<boolean> {
  if (c.kind === 'note' || c.kind === 'link') return sendOnce(c, userId);
  const file = new File([c.blob], c.name, { type: c.type });
  const media = await studio.uploadFile(c.projectId, userId, file, { title: c.title ?? undefined, meta: { duration_seconds: c.duration ?? null } });
  if (c.lines?.length) {
    // The memo is in; losing its dictation shouldn't hold it back.
    try { await studio.addTranscriptLines(media, userId, c.lines, -1); } catch { /* the recording stands on its own */ }
  }
  return false;
}

export interface FlushResult { sent: string[]; /** Sent ids that were already kept, so nothing new was added. */ repeats: string[]; waiting: number; failed: Array<{ id: string; error: string }>; offline: boolean }

let running: Promise<FlushResult> | null = null;

/** Send what's waiting, oldest first. One run at a time. */
export function flush(userId: string, retryFailed = false): Promise<FlushResult> {
  running ??= (async () => {
    const result: FlushResult = { sent: [], repeats: [], waiting: 0, failed: [], offline: false };
    try {
      for (const c of sendOrder((await listOutbox()).filter((w) => ownedBy(w, userId)))) {
        if ((c.error && !retryFailed) || dropped.has(c.id)) continue;
        inFlight = c.id; // set before the first await, so a discard from here on is told it is too late
        try {
          if (!(await has(c.id))) continue;
          const repeat = await send(c, userId);
          await remove(c.id);
          result.sent.push(c.id);
          if (repeat) result.repeats.push(c.id);
        } catch (err) {
          if (isOffline(err, navigator.onLine)) { result.offline = true; break; }
          const error = err instanceof Error ? err.message : 'Could not send';
          await put({ ...c, error });
          result.failed.push({ id: c.id, error });
        } finally { inFlight = null; }
      }
    } finally {
      result.waiting = (await announce()).filter((w) => ownedBy(w, userId)).length;
      running = null;
    }
    return result;
  })();
  return running;
}

/** Throws when the device's storage cannot be read or written. */
export async function discard(id: string): Promise<'removed' | 'sending' | 'gone'> {
  if (inFlight === id) return 'sending';
  dropped.add(id);
  try {
    if (!(await has(id))) return 'gone';
    await remove(id);
    await announce();
    return 'removed';
  } catch (e) {
    dropped.delete(id);
    throw e;
  }
}
