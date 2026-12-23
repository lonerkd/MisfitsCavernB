// Sending the queue of offline writes (see write-queue.ts): when the connection returns, when the page opens, and on a
// timer while something waits. Browser only; `client.ts` starts it once.
import { WRITES_EVENT, WRITES_RETRY_EVENT, flushWrites, loadWrites, replayWrite, type FlushResult, type QueuedWrite, type SendOutcome } from './write-queue';

export const WRITES_RESULT_EVENT = 'mc:writes-result';
const RETRY_MS = 30_000;

export interface SyncDeps {
  restFetch: typeof fetch;
  apikey: string;
  /** The signed-in session's id and a fresh access token, or null. */
  session: () => Promise<{ userId: string; token: string } | null>;
}

export function startWriteSync(d: SyncDeps): () => void {
  if (typeof window === 'undefined') return () => {};

  const send = (token: string) => async (e: QueuedWrite): Promise<SendOutcome> => {
    if (!navigator.onLine) return { kind: 'network' };
    try {
      // replayWrite adds the stale guard: a row changed online since this change was made offline is not overwritten.
      return await replayWrite(e, (url, method, headers, body) =>
        d.restFetch(url, { method, headers: { ...headers, apikey: d.apikey, authorization: `Bearer ${token}` }, body }));
    } catch { return { kind: 'network' }; }
  };

  // Nothing is asked of the auth client while nothing waits on this device.
  const anyWaiting = () => { for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i)?.startsWith('mc:writes:')) return true; return false; };

  const run = async () => {
    if (!navigator.onLine || !anyWaiting()) return;
    const s = await d.session().catch(() => null);
    if (!s || !loadWrites(s.userId).length) return;
    const r: FlushResult = await flushWrites(s.userId, send(s.token));
    if (r.sent || r.refused.length) window.dispatchEvent(new CustomEvent(WRITES_RESULT_EVENT, { detail: r }));
  };

  const timer = window.setInterval(() => { void run(); }, RETRY_MS);
  const onOnline = () => { void run(); };
  window.addEventListener('online', onOnline);
  // "Apply mine" on a refused change puts it back in the queue: send it now rather than at the next tick.
  window.addEventListener(WRITES_RETRY_EVENT, onOnline);
  // The page may open with changes already waiting (a reload, or a return after the connection came back).
  void run();
  return () => { window.clearInterval(timer); window.removeEventListener('online', onOnline); window.removeEventListener(WRITES_RETRY_EVENT, onOnline); };
}

export { WRITES_EVENT };
