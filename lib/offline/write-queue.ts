// Changes made with no connection, for everything (wishlist 4.13). Every save in the suite goes through the one Supabase
// client, so this sits under it: when the device is offline, a write to a table (insert, update, upsert, delete) is kept
// on this device and answered as if it had gone through, and when the connection is back the queue is sent in order.
// The screens already show a change at once; what they never knew was that a save could wait.
//
// What is queued: table writes under /rest/v1/ made while `navigator.onLine` is false. Not queued: reads (the live cache
// shows the last copy), RPC calls (their answers cannot be invented), uploads (Capture's outbox and the media uploader
// have their own queues), sign-in and realtime. A failed request while the browser believes it is online is not queued:
// the request may have reached the server, and sending it again could write twice.
//
// Conflicts: the last write wins, as it does online. When the server refuses a queued change when it is sent (it is no
// longer allowed, the row is gone, a rule changed), the change is dropped, kept in a short "refused" list and the person
// is told what it was and why. A write already made (a lost reply) counts as sent.
//
// Per account: entries carry the account that made them and are only sent while that account is signed in.

const KEY = (userId: string) => `mc:writes:${userId}`;
const REFUSED_KEY = (userId: string) => `mc:writes-refused:${userId}`;
export const WRITES_EVENT = 'mc:writes-changed';
/** A queue over this is not grown (localStorage is small): the write fails as it would have. */
export const MAX_QUEUE_BYTES = 2_500_000;
const MAX_REFUSED = 20;

export interface QueuedWrite {
  id: string;
  userId: string;
  at: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  url: string;
  /** Only what the REST call needs besides credentials (which are added fresh when it is sent). */
  headers: Record<string, string>;
  body: string | null;
  /** The table, for the notice. */
  table: string;
}

export interface RefusedWrite { at: string; table: string; method: string; message: string }

const KEEP_HEADERS = new Set(['content-type', 'prefer', 'accept', 'accept-profile', 'content-profile']);
const WRITE_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * RPC saves that may wait offline: ones whose callers read nothing from the answer, so "it went through" can be said now,
 * and whose meaning does not depend on when they land. Add a name here only after checking both.
 * (`mark_lounge_read` is not one: replayed later it would mark messages read that arrived while offline and were never seen.)
 */
export const QUEUEABLE_RPCS: ReadonlySet<string> = new Set(['set_arc_positions', 'set_paper_edit']);

/** The table a REST write is for (`rpc/<name>` for an allowed RPC), or null when this request is not one that can be queued. */
export function queueableTable(method: string, url: string, restBase: string): string | null {
  if (!WRITE_METHODS.has(method.toUpperCase())) return null;
  if (!url.startsWith(`${restBase}/`)) return null;
  const rest = url.slice(restBase.length + 1).split('?')[0];
  if (rest.startsWith('rpc/')) { const name = rest.slice(4); return QUEUEABLE_RPCS.has(name) ? `rpc/${name}` : null; }
  if (!rest || rest.includes('/')) return null;
  return decodeURIComponent(rest);
}

/** Header names and values from whatever supabase-js passes (a Headers, an array or an object), lower-cased, credentials dropped. */
export function keptHeaders(h: HeadersInit | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!h) return out;
  const put = (k: string, v: string) => { const key = k.toLowerCase(); if (KEEP_HEADERS.has(key)) out[key] = v; };
  if (typeof Headers !== 'undefined' && h instanceof Headers) h.forEach((v, k) => put(k, v));
  else if (Array.isArray(h)) h.forEach(([k, v]) => put(k, v));
  else Object.entries(h).forEach(([k, v]) => put(k, String(v)));
  return out;
}

const wantsRows = (headers: Record<string, string>) => /return=representation/.test(headers.prefer ?? '');
const wantsObject = (headers: Record<string, string>) => /vnd\.pgrst\.object/.test(headers.accept ?? '');

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

/** The columns a write asked back (`select=`), or null when it asked for all of them. */
const selectedColumns = (url: string): string | null => {
  const q = url.split('?')[1];
  if (!q) return null;
  for (const pair of q.split('&')) {
    const [k, v] = pair.split('=');
    if (k === 'select') return decodeURIComponent(v ?? '');
  }
  return null;
};

/**
 * Make the entry for a write. An insert whose caller asked for the new row back gets a client-made `id` when it has none,
 * so the answer given now carries the id the row will have, and a resend after a lost reply cannot write it twice.
 * Only when the row plainly has an `id` to give: a caller selecting named columns without `id` (a composite-key upsert,
 * say `crew_capability_overrides` selecting `capability`) is writing to a table that may have no `id` column at all, and
 * inventing one makes the send fail with an unknown column after the screen already showed success.
 */
export function makeEntry(
  req: { method: string; url: string; headers: HeadersInit | undefined; body: string | null },
  table: string, userId: string, now: Date = new Date(), id: () => string = newId,
): QueuedWrite {
  const headers = keptHeaders(req.headers);
  let body = req.body;
  const select = selectedColumns(req.url);
  const rowHasId = select === null || /(^|,)\s*(\*|id)\s*(,|$)/.test(select);
  const upsert = /resolution=merge-duplicates/.test(headers.prefer ?? '');
  if (req.method.toUpperCase() === 'POST' && body && wantsRows(headers) && rowHasId && !(upsert && select === null)) {
    try {
      const parsed = JSON.parse(body) as unknown;
      const give = (row: unknown) => (row && typeof row === 'object' && !Array.isArray(row) && !('id' in row) ? { id: id(), ...(row as object) } : row);
      body = JSON.stringify(Array.isArray(parsed) ? parsed.map(give) : give(parsed));
    } catch { /* not JSON: sent as it was made */ }
  }
  return { id: id(), userId, at: now.toISOString(), method: req.method.toUpperCase() as QueuedWrite['method'], url: req.url, headers, body, table };
}

/** The `id=eq.…` a write was aimed at, when its address names one row. */
const aimedId = (url: string): string | null => {
  const m = /[?&]id=eq\.([^&]+)/.exec(url);
  return m ? decodeURIComponent(m[1]) : null;
};

/**
 * The answer given to the screen for a write that waits: what the server would have said, as far as it can be known now.
 * Callers read this row back and file it by `id` and sort by `created_at`, so both are filled from what is known here
 * (the row the write was aimed at; when the change was made) rather than left undefined to break the list it lands in.
 * A delete that asked for its rows gets the row it removed, not an empty list: empty reads as "nothing changed" and the
 * screen would report a failure for a delete that is queued and will happen.
 */
export function queuedResponse(e: QueuedWrite): Response {
  const rows = wantsRows(e.headers) && !e.table.startsWith('rpc/');
  const mark = { 'content-type': 'application/json', 'x-mc-queued': '1' };
  if (!rows) return new Response(null, { status: e.method === 'POST' && !e.table.startsWith('rpc/') ? 201 : 204, headers: { 'x-mc-queued': '1' } });
  if (e.method === 'DELETE') {
    const id = aimedId(e.url);
    const list = [id ? { id } : {}];
    return new Response(JSON.stringify(wantsObject(e.headers) ? list[0] : list), { status: 200, headers: mark });
  }
  let payload: unknown = [];
  if (e.body) {
    try { payload = JSON.parse(e.body); } catch { payload = []; }
  }
  const fill = (row: unknown): unknown => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return row;
    const out = { ...(row as Record<string, unknown>) };
    const id = aimedId(e.url);
    if (!('id' in out) && id) out.id = id;
    if (e.method === 'POST' && !('created_at' in out)) out.created_at = e.at;
    return out;
  };
  const list = (Array.isArray(payload) ? payload : [payload]).map(fill);
  const out = wantsObject(e.headers) ? (list[0] ?? null) : list;
  return new Response(JSON.stringify(out), { status: e.method === 'POST' ? 201 : 200, headers: mark });
}

// ── On this device ───────────────────────────────────────────────

function readList<T>(key: string): T[] {
  try { const raw = localStorage.getItem(key); const v = raw ? JSON.parse(raw) as unknown : []; return Array.isArray(v) ? v as T[] : []; } catch { return []; }
}
function writeList(key: string, list: unknown[]): boolean {
  try { if (list.length) localStorage.setItem(key, JSON.stringify(list)); else localStorage.removeItem(key); return true; } catch { return false; }
}
const announce = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event(WRITES_EVENT)); };

export const loadWrites = (userId: string): QueuedWrite[] => readList<QueuedWrite>(KEY(userId));
export const loadRefused = (userId: string): RefusedWrite[] => readList<RefusedWrite>(REFUSED_KEY(userId));
export const clearRefused = (userId: string) => { writeList(REFUSED_KEY(userId), []); announce(); };
/** Remove one refused change from the list (the person has read it). */
export const dismissRefused = (userId: string, at: string, table: string) => { writeList(REFUSED_KEY(userId), loadRefused(userId).filter((r) => !(r.at === at && r.table === table))); announce(); };

/** Add a write to the end of the account's queue. False when it cannot be kept (full or blocked). */
export function enqueueWrite(e: QueuedWrite): boolean {
  const list = loadWrites(e.userId);
  const size = list.reduce((n, w) => n + (w.body?.length ?? 0) + w.url.length, 0) + (e.body?.length ?? 0);
  if (size > MAX_QUEUE_BYTES) return false;
  const ok = writeList(KEY(e.userId), [...list, e]);
  if (ok) announce();
  return ok;
}

// ── Sending ──────────────────────────────────────────────────────

export type SendOutcome = { kind: 'sent' } | { kind: 'network' } | { kind: 'auth' } | { kind: 'refused'; message: string };

/**
 * The headers a queued write is sent with. An update or a delete asks for the rows it touched, so a write that changed
 * nothing (the row is gone, or no longer yours to change) can be told from one that did.
 */
export function sendHeaders(e: Pick<QueuedWrite, 'method' | 'headers'>): Record<string, string> {
  if ((e.method === 'PATCH' || e.method === 'DELETE') && !/return=/.test(e.headers.prefer ?? '')) {
    return { ...e.headers, prefer: [e.headers.prefer, 'return=representation'].filter(Boolean).join(',') };
  }
  return e.headers;
}

export const NOTHING_CHANGED = 'Nothing was changed: the item was removed, or you can no longer change it.';

/** What the server's answer to one queued write means. */
export async function judge(res: Response, method: string = 'POST'): Promise<SendOutcome> {
  if (res.ok) {
    if ((method === 'PATCH' || method === 'DELETE') && res.status === 200) {
      try { const rows = await res.clone().json() as unknown; if (Array.isArray(rows) && rows.length === 0) return { kind: 'refused', message: NOTHING_CHANGED }; } catch { /* no rows to read: counts as sent */ }
    }
    return { kind: 'sent' };
  }
  if (res.status === 401) return { kind: 'auth' };
  // A timeout, a rate limit or a server error is the server not answering, not it saying no: the write stays queued
  // and the flush stops, as it does when the connection drops. Dropping it here would lose the change for good.
  if (res.status === 408 || res.status === 429 || res.status >= 500) return { kind: 'network' };
  let message = `The server said no (${res.status})`;
  let code = '';
  try { const j = await res.json() as { message?: string; code?: string }; if (j.message) message = j.message; code = j.code ?? ''; } catch { /* no body */ }
  // A duplicate key means it was already written (the reply to an earlier try was lost).
  if (res.status === 409 && code === '23505') return { kind: 'sent' };
  return { kind: 'refused', message };
}

export interface FlushResult { sent: number; refused: RefusedWrite[]; left: number; stopped: 'network' | 'auth' | null }

let flushing = false;

/**
 * Send the account's queue in order. A lost connection or an expired sign-in stops it and keeps what is left; a refused
 * change is dropped and recorded; the rest go on.
 */
export async function flushWrites(userId: string, send: (e: QueuedWrite) => Promise<SendOutcome>): Promise<FlushResult> {
  const none: FlushResult = { sent: 0, refused: [], left: loadWrites(userId).length, stopped: null };
  if (flushing) return none;
  flushing = true;
  try {
    let sent = 0;
    const refused: RefusedWrite[] = [];
    let stopped: FlushResult['stopped'] = null;
    for (;;) {
      const next = loadWrites(userId)[0];
      if (!next) break;
      let outcome: SendOutcome;
      try { outcome = await send(next); } catch { outcome = { kind: 'network' }; }
      if (outcome.kind === 'network' || outcome.kind === 'auth') { stopped = outcome.kind; break; }
      // Drop it from the front (writes made meanwhile were appended behind it).
      writeList(KEY(userId), loadWrites(userId).filter((w) => w.id !== next.id));
      if (outcome.kind === 'sent') sent++;
      else refused.push({ at: next.at, table: next.table, method: next.method, message: outcome.message });
    }
    if (refused.length) writeList(REFUSED_KEY(userId), [...loadRefused(userId), ...refused].slice(-MAX_REFUSED));
    announce();
    return { sent, refused, left: loadWrites(userId).length, stopped };
  } finally {
    flushing = false;
  }
}

// ── The fetch the client uses ────────────────────────────────────

export interface QueuedFetchDeps {
  base: typeof fetch;
  /** `https://project.supabase.co/rest/v1` */
  restBase: string;
  online: () => boolean;
  /** The signed-in account's id, read from the stored session (works offline); null when nobody is. */
  userId: () => Promise<string | null>;
}

/** A `fetch` that keeps table writes made offline instead of failing them. Everything else passes straight through. */
export function createQueuedFetch(d: QueuedFetchDeps): typeof fetch {
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : null;
    const method = (init?.method ?? 'GET').toUpperCase();
    if (!url || d.online()) return d.base(input, init);
    const table = queueableTable(method, url, d.restBase);
    const body = init?.body ?? null;
    if (!table || (body !== null && typeof body !== 'string')) return d.base(input, init);
    const uid = await d.userId();
    if (!uid) return d.base(input, init);
    const entry = makeEntry({ method, url, headers: init?.headers, body }, table, uid);
    return enqueueWrite(entry) ? queuedResponse(entry) : d.base(input, init);
  };
}
