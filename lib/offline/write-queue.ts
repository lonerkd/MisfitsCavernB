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
// Conflicts: a queued edit or delete is sent with `updated_at=lte.<when it was made>` added, so a row changed online
// after the offline change was made is not overwritten by the older change: it is refused, kept in the "refused" list
// and the person is told a newer change was kept. Tables with no `updated_at` column are sent as before (nothing to
// compare). A single-row upsert is checked the same way before it is sent. When the server refuses a queued change
// (it is no longer allowed, the row is gone, a rule changed), the change is dropped, recorded and the person is told
// what it was and why. A write already made (a lost reply) counts as sent.
//
// A change refused because a newer one was kept keeps what it would have sent (when it is small), so the person can
// choose "Apply mine": it goes back in the queue guarded from that moment, so it replaces the newer change they saw,
// and is refused again only if the item changes once more before it lands (owner call delegated, 2026-12-12).
//
// Several tabs: the queue lives in localStorage, shared by every tab, so sending and adding run under a Web Lock
// (`navigator.locks`, one per account) — two tabs cannot send the same change twice or overwrite each other's queue.
// Where Web Locks are missing the old behaviour stands (no worse than before); adding waits only a few seconds for
// the lock, then adds anyway rather than lose the change.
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
  /**
   * The moment the stale guard compares the row's `updated_at` against: when the change was made, moved forward
   * when an earlier queued change to the same row is sent (that send bumps `updated_at`, and must not make the
   * next change in the same chain look stale). Absent on entries queued before the guard existed: `at` is used.
   */
  guardAt?: string;
}

/** What a refused change would have sent, kept so the person can apply it anyway. */
export type RetryWrite = Pick<QueuedWrite, 'method' | 'url' | 'headers' | 'body'>;

export interface RefusedWrite {
  at: string; table: string; method: string; message: string;
  /** Sent to some rows, not others. */
  partial?: boolean;
  /** Present only on a change refused because a newer one was kept, and only when small enough to keep. */
  retry?: RetryWrite;
}

/** A refused change bigger than this keeps no copy to apply again (localStorage is small; twenty are kept). */
export const MAX_RETRY_BYTES = 50_000;
/** Asks the sender to try the queue now (after "Apply mine"). */
export const WRITES_RETRY_EVENT = 'mc:writes-retry';

const KEEP_HEADERS = new Set(['content-type', 'prefer', 'accept', 'accept-profile', 'content-profile']);
const WRITE_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * RPC saves that may wait offline: ones whose callers read nothing from the answer (or build it themselves when the save
 * waits), so "it went through" can be said now, and whose meaning does not depend on when they land. Add a name here only
 * after checking both.
 * (`mark_lounge_read` is not one: replayed later it would mark messages read that arrived while offline and were never seen.)
 * `set_my_ui_prefs` merges the keys it is sent over the account's preferences (a shallow `||`), so the same patch means
 * the same later; `saveUiPrefs` builds the answer from the copy it holds when the save waits.
 * `patch_project_settings` is the same shallow `||` over a project's settings, and no caller of `patchProjectSettings`
 * reads its answer (pinned in `write-queue.test.ts`); a patch refused later (not the owner) is told like any other.
 */
export const QUEUEABLE_RPCS: ReadonlySet<string> = new Set(['set_arc_positions', 'set_paper_edit', 'set_my_ui_prefs', 'patch_project_settings']);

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

// ── The server's clock ───────────────────────────────────────────
// The guard compares the moment a change was made with the server's `updated_at`, so a device clock that is out by
// minutes refuses good edits (slow) or overwrites newer ones (fast). The difference is read from the `Date` header of
// ordinary online requests and remembered on this device.

const SKEW_KEY = 'mc:clock-skew';
/** A difference smaller than this is left alone: `Date` is whole seconds and a request takes time. */
export const SKEW_TOLERANCE_MS = 30_000;
/** A reply slower than this says too little about when the server stamped it. */
const MAX_ROUND_TRIP_MS = 10_000;

/** Remember how far the server's clock is from this one, from a reply's `Date` header (absent: nothing changes). */
export function noteServerTime(res: Response, sentAt: number, receivedAt: number): void {
  const server = Date.parse(res.headers.get('date') ?? '');
  if (!Number.isFinite(server) || receivedAt - sentAt > MAX_ROUND_TRIP_MS) return;
  const skew = server + 500 - (sentAt + receivedAt) / 2;
  try {
    if (Math.abs(skew) > SKEW_TOLERANCE_MS) localStorage.setItem(SKEW_KEY, String(Math.round(skew)));
    else localStorage.removeItem(SKEW_KEY);
  } catch { /* blocked: the device's own clock is used */ }
}

const clockSkew = (): number => { try { return Number(localStorage.getItem(SKEW_KEY)) || 0; } catch { return 0; } };
/** Now, as the server would say it. */
const serverNow = (): string => new Date(Date.now() + clockSkew()).toISOString();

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
/**
 * "Apply mine": put a change refused as stale back in the queue, its guard moved to now, so it replaces the newer
 * change the person was told about (and is refused again only if the item changes once more before it lands).
 * Returns false when there is nothing to apply (no copy was kept, or it is gone).
 */
export async function reapplyRefused(userId: string, at: string, table: string, lock: QueueLock = withQueueLock): Promise<boolean> {
  const r = loadRefused(userId).find((x) => x.at === at && x.table === table);
  if (!r?.retry) return false;
  const entry: QueuedWrite = { id: newId(), userId, at: r.at, guardAt: serverNow(), table: r.table, ...r.retry };
  if (!(await enqueueWriteLocked(entry, lock))) return false;
  dismissRefused(userId, at, table);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(WRITES_RETRY_EVENT));
  return true;
}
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

// ── One tab at a time ────────────────────────────────────────────

/** Runs `fn` holding the account's queue lock. Injectable so tests can stand in for a second tab. */
export type QueueLock = <T>(name: string, fn: () => Promise<T>, waitMs?: number) => Promise<T>;

export const queueLockName = (userId: string) => `mc:writes-lock:${userId}`;

/**
 * The Web Locks lock, where the browser has it: held across tabs, released if the holding tab closes. With
 * `waitMs`, giving up waiting runs `fn` unlocked instead of not at all (adding a change must not lose it).
 */
export const withQueueLock: QueueLock = async (name, fn, waitMs) => {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks) return fn();
  if (waitMs === undefined) return locks.request(name, fn);
  if (typeof AbortSignal === 'undefined' || typeof AbortSignal.timeout !== 'function') return fn();
  try {
    return await locks.request(name, { signal: AbortSignal.timeout(waitMs) }, fn);
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'AbortError' || err.name === 'TimeoutError')) return fn();
    throw err;
  }
};

/** Add a write under the queue lock, so another tab sending the queue cannot overwrite it (or be overwritten). */
export const enqueueWriteLocked = (e: QueuedWrite, lock: QueueLock = withQueueLock): Promise<boolean> =>
  lock(queueLockName(e.userId), async () => enqueueWrite(e), 3_000);

// ── Sending ──────────────────────────────────────────────────────

/** `skipped`, on a sent write: part of it was refused (a multi-row edit or delete that left newer rows alone), said in words. */
export type SendOutcome = { kind: 'sent'; skipped?: string } | { kind: 'network' } | { kind: 'auth' } | { kind: 'refused'; message: string };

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
  // A reorder replayed with the moment it was made, refused because a row it moves changed after (20261219080500).
  if (res.status === 409 && code === 'PT409') return { kind: 'refused', message: STALE_MESSAGE };
  return { kind: 'refused', message };
}

export const STALE_MESSAGE = 'A newer change to this was saved after this one was made offline, so the newer change was kept.';

/** Said when a multi-row change went to some rows and left others because they were changed online after it was made. */
export const partlyStale = (n: number) =>
  `Part of this change was not made: ${n} ${n === 1 ? 'item was' : 'items were'} changed online after it was made offline, so the newer ${n === 1 ? 'change was' : 'changes were'} kept.`;

/** The row a write is aimed at (`table:id`), when it names one: by its address, or by the id in a single-row body. */
export function rowKey(e: QueuedWrite): string | null {
  const aimed = aimedId(e.url);
  if (aimed) return `${e.table}:${aimed}`;
  if (e.body) {
    try {
      const parsed = JSON.parse(e.body) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && typeof (parsed as { id?: unknown }).id === 'string') {
        return `${e.table}:${(parsed as { id: string }).id}`;
      }
    } catch { /* not JSON */ }
  }
  return null;
}

/** A record named by columns other than `id`, written the same way by an upsert and by a filtered edit or delete. */
const columnKey = (table: string, record: Record<string, unknown>) =>
  `${table}|${Object.keys(record).sort().map((c) => `${c}=${encodeURIComponent(String(record[c]))}`).join('&')}`;

/**
 * An upsert matched on columns other than `id` (a production record: project, kind, item), with the rows it names
 * (`rows`) and the rows that lack a value for one of those columns (`loose`: the database fills the column, or the row
 * cannot match an existing one, so it is an insert and there is nothing newer to protect). Null when it is not one, or
 * no row names its record.
 */
function keyedUpsert(e: QueuedWrite): { columns: string[]; rows: Record<string, unknown>[]; loose: Record<string, unknown>[] } | null {
  if (e.method !== 'POST' || e.table.startsWith('rpc/') || !e.body) return null;
  if (!/resolution=merge-duplicates/.test(e.headers.prefer ?? '')) return null;
  const conflict = new URLSearchParams(e.url.split('?')[1] ?? '').get('on_conflict');
  if (!conflict || conflict === 'id') return null;
  const columns = conflict.split(',');
  try {
    const parsed = JSON.parse(e.body) as unknown;
    const rows = (Array.isArray(parsed) ? parsed : [parsed]) as Record<string, unknown>[];
    const named = (r: Record<string, unknown>) => !!r && columns.every((c) => ['string', 'number'].includes(typeof r[c]));
    const keyed = rows.filter(named);
    return keyed.length ? { columns, rows: keyed, loose: rows.filter((r) => !named(r)) } : null;
  } catch { return null; }
}

const pick = (row: Record<string, unknown>, columns: string[]) => Object.fromEntries(columns.map((c) => [c, row[c]]));

/** The most records one filtered write is expanded into for chaining. */
const MAX_FILTER_KEYS = 500;

/** The records an `eq.` / `in.()` filtered edit or delete names, as `columnKey`s. Empty for any other kind of filter. */
function filterKeys(table: string, url: string): string[] {
  let records: Record<string, string>[] = [{}];
  for (const [column, filter] of new URLSearchParams(url.split('?')[1] ?? '')) {
    if (['select', 'order', 'limit', 'offset', 'columns'].includes(column)) continue;
    let values: string[];
    if (filter.startsWith('eq.')) values = [filter.slice(3)];
    else if (filter.startsWith('in.(')) values = (filter.slice(4, -1).match(/"(?:\\.|[^"\\])*"|[^,]+/g) ?? []).map((v) => (v.startsWith('"') ? v.slice(1, -1).replace(/\\(.)/g, '$1') : v));
    else return [];
    if (records.length * values.length > MAX_FILTER_KEYS) return [];
    records = records.flatMap((r) => values.map((v) => ({ ...r, [column]: v })));
  }
  return records.filter((r) => Object.keys(r).length).map((r) => columnKey(table, r));
}

/**
 * Every key a write's send bumps, so the later queued changes it shares one with are moved past it: they are the same
 * chain of offline edits, not stale against each other. The row (`rowKey`); each row of a multi-row upsert; each beat a
 * beat move names (as `character_arcs:<id>`, the key an edit to that beat has); the project of a paper edit; and, for an
 * edit or delete by filter, the table and its filters.
 */
export function chainKeys(e: QueuedWrite): string[] {
  const keyed = keyedUpsert(e);
  const one = rowKey(e);
  if (keyed) return [...(one ? [one] : []), ...keyed.rows.map((r) => columnKey(e.table, pick(r, keyed.columns)))];
  if (one) return [one];
  let body: unknown = null;
  try { body = e.body ? JSON.parse(e.body) : null; } catch { /* not JSON */ }
  if (e.table === 'rpc/set_arc_positions') {
    const ids = (body as { p_ids?: unknown } | null)?.p_ids;
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string').map((id) => `character_arcs:${id}`) : [];
  }
  if (e.table === 'rpc/set_paper_edit') {
    const project = (body as { p_project?: unknown } | null)?.p_project;
    return typeof project === 'string' ? [`rpc/set_paper_edit:${project}`] : [];
  }
  if (e.table.startsWith('rpc/')) return [];
  if (Array.isArray(body)) {
    return body.filter((r) => r && typeof r === 'object' && typeof (r as { id?: unknown }).id === 'string').map((r) => `${e.table}:${(r as { id: string }).id}`);
  }
  if (e.method === 'PATCH' || e.method === 'DELETE') {
    const filters = (e.url.split('?')[1] ?? '').split('&').filter((pair) => pair && !/^(select|order|limit|offset)=/.test(pair)).sort().join('&');
    return filters ? [`${e.table}?${filters}`, ...filterKeys(e.table, e.url)] : [];
  }
  return [];
}

/** The queueable RPCs that take the moment a replayed call was made (`p_made_at`) and refuse it when a row changed since. */
export const MADE_AT_RPCS: ReadonlySet<string> = new Set(['rpc/set_arc_positions', 'rpc/set_paper_edit']);

/**
 * The address a queued edit or delete is sent to: the original, plus `updated_at=lte.<guard moment>` so it only
 * touches rows not changed since the change was made. Null when no guard applies (an insert, an RPC, or a write
 * that already filters on `updated_at` itself).
 */
export function guardedUrl(e: QueuedWrite): string | null {
  if (e.method !== 'PATCH' && e.method !== 'DELETE') return null;
  if (e.table.startsWith('rpc/')) return null;
  if (/[?&]updated_at=/.test(e.url)) return null;
  const sep = e.url.includes('?') ? '&' : '?';
  return `${e.url}${sep}updated_at=lte.${encodeURIComponent(e.guardAt ?? e.at)}`;
}

/** Whether this is a single-row upsert, the one insert shape that can overwrite a row that already exists. */
const upsertRowId = (e: QueuedWrite): string | null => {
  if (e.method !== 'POST' || e.table.startsWith('rpc/')) return null;
  if (!/resolution=merge-duplicates/.test(e.headers.prefer ?? '')) return null;
  const key = rowKey(e);
  return key ? key.slice(e.table.length + 1) : null;
};

/**
 * The rows of a multi-row upsert, when each names its id and the conflict is on `id` (the only key a probe by id can
 * speak for). Null for anything else, which is sent as before.
 */
const upsertRowsById = (e: QueuedWrite): { id: string }[] | null => {
  if (e.method !== 'POST' || e.table.startsWith('rpc/') || !e.body) return null;
  if (!/resolution=merge-duplicates/.test(e.headers.prefer ?? '')) return null;
  const conflict = new URLSearchParams(e.url.split('?')[1] ?? '').get('on_conflict');
  if (conflict && conflict !== 'id') return null;
  try {
    const rows = JSON.parse(e.body) as unknown;
    if (!Array.isArray(rows) || rows.length < 2) return null;
    if (rows.some((r) => !r || typeof r !== 'object' || typeof (r as { id?: unknown }).id !== 'string')) return null;
    return rows as { id: string }[];
  } catch { return null; }
};

/** One REST call for a replay, with credentials already added by the caller. */
export type ReplayFetch = (url: string, method: string, headers: Record<string, string>, body: string | null) => Promise<Response>;

const noUpdatedAtColumn = async (res: Response): Promise<boolean> => {
  if (res.status !== 400) return false;
  try { const j = await res.clone().json() as { code?: string }; return j.code === '42703'; } catch { return false; }
};

/**
 * How many rows a sent multi-row edit or delete left alone because they are newer than the change: the rows the write
 * still matches, not among those it touched, changed after its guard moment. Zero when that cannot be read (the touched
 * rows carry no id, or the read fails): the write went through, and an unreadable count is not a refusal.
 */
async function skippedRows(res: Response, probeUrl: string, guardAt: string, call: ReplayFetch): Promise<number> {
  let touched: Set<string>;
  try {
    const rows = await res.json() as { id?: unknown }[];
    if (!Array.isArray(rows) || rows.some((r) => typeof r?.id !== 'string')) return 0;
    touched = new Set(rows.map((r) => r.id as string));
  } catch { return 0; }
  const probe = await call(probeUrl, 'GET', { accept: 'application/json' }, null).catch(() => null);
  if (!probe?.ok) return 0;
  const left = await probe.json().catch(() => []) as { id?: string; updated_at?: string | null }[];
  if (!Array.isArray(left)) return 0;
  const at = Date.parse(guardAt);
  return left.filter((r) => r.id && !touched.has(r.id) && r.updated_at && Date.parse(r.updated_at) > at).length;
}

/** `replayWrite` for a `keyedUpsert`: the newer rows are left out, matched on every conflict column together. */
async function replayKeyed(e: QueuedWrite, { columns, rows, loose }: { columns: string[]; rows: Record<string, unknown>[]; loose: Record<string, unknown>[] }, headers: Record<string, string>, call: ReplayFetch): Promise<SendOutcome> {
  const send = async (body: string | null) => judge(await call(e.url, e.method, headers, body), e.method);
  const quoted = (v: unknown) => `"${String(v).replace(/["\\]/g, '\\$&')}"`;
  const filters = columns.map((c) => `${c}=in.(${encodeURIComponent([...new Set(rows.map((r) => quoted(r[c])))].join(','))})`);
  const probe = await call(`${e.url.split('?')[0]}?${filters.join('&')}&select=${[...columns, 'updated_at'].join(',')}`, 'GET', { accept: 'application/json' }, null);
  if (!probe.ok) {
    // A probe the server will not answer (no `updated_at` column, too long an address) must not cost the change.
    const outcome = await judge(probe, 'GET');
    return outcome.kind === 'refused' ? send(e.body) : outcome;
  }
  const seen = await probe.json().catch(() => []) as Record<string, unknown>[];
  const at = Date.parse(e.guardAt ?? e.at);
  const newer = new Set((Array.isArray(seen) ? seen : [])
    .filter((r) => typeof r.updated_at === 'string' && Date.parse(r.updated_at) > at)
    .map((r) => columnKey(e.table, pick(r, columns))));
  const kept = rows.filter((r) => !newer.has(columnKey(e.table, pick(r, columns))));
  if (kept.length === rows.length) return send(e.body);
  if (!kept.length && !loose.length) return { kind: 'refused', message: STALE_MESSAGE };
  const outcome = await send(JSON.stringify([...kept, ...loose]));
  return outcome.kind === 'sent' ? { kind: 'sent', skipped: partlyStale(rows.length - kept.length) } : outcome;
}

/**
 * Send one queued write, refusing to overwrite a row changed online after the change was made offline.
 * An edit or delete carries the guard in its address, so the check and the write are one step on the server;
 * if it touches nothing, the row is read back to tell "changed since" (refused, newer kept) from "gone"
 * (the usual nothing-changed refusal) and from a row whose `updated_at` is empty (sent unguarded).
 * A table with no `updated_at` column answers 400/42703 to the guarded address and is then sent as before.
 */
export async function replayWrite(e: QueuedWrite, call: ReplayFetch): Promise<SendOutcome> {
  const headers = sendHeaders(e);
  const keyed = keyedUpsert(e);
  if (keyed) return replayKeyed(e, keyed, headers, call);
  const many = upsertRowsById(e);
  if (many) {
    // A multi-row upsert (a reorder, a batch save): read each row's updated_at first, leave out the rows changed online
    // after the change was made, and send the rest, saying how many were left (BACKLOG 3.65, offline queue (2)).
    const base = e.url.split('?')[0];
    const ids = many.map((r) => r.id);
    const probe = await call(`${base}?id=in.(${ids.map(encodeURIComponent).join(',')})&select=id,updated_at`, 'GET', { accept: 'application/json' }, null);
    if (probe.ok) {
      const seen = await probe.json().catch(() => []) as { id?: string; updated_at?: string | null }[];
      const at = Date.parse(e.guardAt ?? e.at);
      const stale = new Set((Array.isArray(seen) ? seen : []).filter((r) => r.id && r.updated_at && Date.parse(r.updated_at) > at).map((r) => r.id as string));
      if (stale.size === ids.length) return { kind: 'refused', message: STALE_MESSAGE };
      if (stale.size) {
        const outcome = await judge(await call(e.url, e.method, headers, JSON.stringify(many.filter((r) => !stale.has(r.id)))), e.method);
        return outcome.kind === 'sent' ? { kind: 'sent', skipped: partlyStale(stale.size) } : outcome;
      }
    } else if (!(await noUpdatedAtColumn(probe))) {
      return judge(probe, e.method);
    }
    return judge(await call(e.url, e.method, headers, e.body), e.method);
  }
  const upsertId = upsertRowId(e);
  if (upsertId) {
    const base = e.url.split('?')[0];
    const probe = await call(`${base}?id=eq.${encodeURIComponent(upsertId)}&select=updated_at`, 'GET', { accept: 'application/json' }, null);
    if (probe.ok) {
      const rows = await probe.json().catch(() => []) as { updated_at?: string | null }[];
      const seen = rows[0]?.updated_at;
      if (seen && Date.parse(seen) > Date.parse(e.guardAt ?? e.at)) return { kind: 'refused', message: STALE_MESSAGE };
    } else if (!(await noUpdatedAtColumn(probe))) {
      return judge(probe, e.method);
    }
    return judge(await call(e.url, e.method, headers, e.body), e.method);
  }

  if (MADE_AT_RPCS.has(e.table) && e.body) {
    let args: Record<string, unknown> | null = null;
    try { const parsed = JSON.parse(e.body) as unknown; if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) args = parsed as Record<string, unknown>; } catch { /* sent as it was */ }
    if (args) {
      const res = await call(e.url, e.method, headers, JSON.stringify({ ...args, p_made_at: e.guardAt ?? e.at }));
      // A database that does not take p_made_at yet (before its migration) answers PGRST202: send it as it was made.
      if (res.status === 404) {
        let code = '';
        try { code = ((await res.clone().json()) as { code?: string }).code ?? ''; } catch { /* no body */ }
        if (code === 'PGRST202') return judge(await call(e.url, e.method, headers, e.body), e.method);
      }
      return judge(res, e.method);
    }
  }

  const guarded = guardedUrl(e);
  if (!guarded) return judge(await call(e.url, e.method, headers, e.body), e.method);
  // The guard's answer is read from the rows touched, so a guarded send always asks for them back — with
  // `return=minimal` a write the guard stopped would look exactly like one that went through.
  const guardedHeaders = { ...headers, prefer: (headers.prefer ?? '').replace(/return=[^,]*/, 'return=representation') || 'return=representation' };
  if (!/return=representation/.test(guardedHeaders.prefer)) guardedHeaders.prefer += ',return=representation';

  const res = await call(guarded, e.method, guardedHeaders, e.body);
  if (await noUpdatedAtColumn(res)) return judge(await call(e.url, e.method, headers, e.body), e.method);
  const outcome = await judge(res, e.method);
  const base = e.url.split('?')[0];
  const filters = (e.url.split('?')[1] ?? '').split('&').filter((pair) => pair && !/^(select|order|limit|offset)=/.test(pair)).join('&');
  // A change aimed at several rows can go to some and leave the newer ones: count what it left and say so.
  if (outcome.kind === 'sent' && !aimedId(e.url)) {
    const skipped = await skippedRows(res, `${base}?${filters ? `${filters}&` : ''}select=id,updated_at`, e.guardAt ?? e.at, call);
    return skipped ? { kind: 'sent', skipped: partlyStale(skipped) } : outcome;
  }
  if (outcome.kind !== 'refused' || outcome.message !== NOTHING_CHANGED) return outcome;

  // Touched nothing: read the row(s) the write was aimed at to say why.
  const probe = await call(`${base}?${filters ? `${filters}&` : ''}select=updated_at`, 'GET', { accept: 'application/json' }, null);
  if (!probe.ok) return outcome;
  const rows = await probe.json().catch(() => []) as { updated_at?: string | null }[];
  if (!rows.length) return outcome;
  const guardAt = e.guardAt ?? e.at;
  if (rows.some((r) => r.updated_at && Date.parse(r.updated_at) > Date.parse(guardAt))) return { kind: 'refused', message: STALE_MESSAGE };
  // The row is there and not newer (an empty `updated_at` slipped past the guard): send it as it was made.
  return judge(await call(e.url, e.method, headers, e.body), e.method);
}

export interface FlushResult { sent: number; refused: RefusedWrite[]; left: number; stopped: 'network' | 'auth' | null }

/**
 * Send the account's queue in order, under the queue lock so another tab cannot send the same changes or lose
 * ones added meanwhile. A lost connection or an expired sign-in stops it and keeps what is left; a refused
 * change is dropped and recorded; the rest go on.
 */
export async function flushWrites(
  userId: string, send: (e: QueuedWrite) => Promise<SendOutcome>, lock: QueueLock = withQueueLock,
): Promise<FlushResult> {
  return lock(queueLockName(userId), async () => {
    let sent = 0;
    const refused: RefusedWrite[] = [];
    let stopped: FlushResult['stopped'] = null;
    for (;;) {
      const next = loadWrites(userId)[0];
      if (!next) break;
      let outcome: SendOutcome;
      try { outcome = await send(next); } catch { outcome = { kind: 'network' }; }
      if (outcome.kind === 'network' || outcome.kind === 'auth') { stopped = outcome.kind; break; }
      // Drop it from the front (writes made meanwhile were appended behind it). A change just sent bumps its
      // row's `updated_at`, so later queued changes to the same row get their guard moment moved past it —
      // they are the same chain of offline edits, not stale against each other.
      const keys = new Set(outcome.kind === 'sent' ? chainKeys(next) : []);
      const now = serverNow();
      writeList(KEY(userId), loadWrites(userId)
        .filter((w) => w.id !== next.id)
        .map((w) => (keys.size && chainKeys(w).some((k) => keys.has(k)) ? { ...w, guardAt: now } : w)));
      if (outcome.kind === 'sent') {
        sent++;
        if (outcome.skipped) refused.push({ at: next.at, table: next.table, method: next.method, message: outcome.skipped, partial: true });
      } else {
        const keep = outcome.message === STALE_MESSAGE && (next.body?.length ?? 0) <= MAX_RETRY_BYTES;
        refused.push({
          at: next.at, table: next.table, method: next.method, message: outcome.message,
          ...(keep ? { retry: { method: next.method, url: next.url, headers: next.headers, body: next.body } } : {}),
        });
      }
    }
    if (refused.length) writeList(REFUSED_KEY(userId), [...loadRefused(userId), ...refused].slice(-MAX_REFUSED));
    announce();
    return { sent, refused, left: loadWrites(userId).length, stopped };
  });
}

// ── The fetch the client uses ────────────────────────────────────

export interface QueuedFetchDeps {
  base: typeof fetch;
  /** `https://project.supabase.co/rest/v1` */
  restBase: string;
  online: () => boolean;
  /** The signed-in account's id, read from the stored session (works offline); null when nobody is. */
  userId: () => Promise<string | null>;
  lock?: QueueLock;
}

/** A `fetch` that keeps table writes made offline instead of failing them. Everything else passes straight through. */
export function createQueuedFetch(d: QueuedFetchDeps): typeof fetch {
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : null;
    const method = (init?.method ?? 'GET').toUpperCase();
    if (!url) return d.base(input, init);
    if (d.online()) {
      const sentAt = Date.now();
      const res = await d.base(input, init);
      if (url.startsWith(`${d.restBase}/`)) noteServerTime(res, sentAt, Date.now());
      return res;
    }
    const table = queueableTable(method, url, d.restBase);
    const body = init?.body ?? null;
    if (!table || (body !== null && typeof body !== 'string')) return d.base(input, init);
    const uid = await d.userId();
    if (!uid) return d.base(input, init);
    const entry = makeEntry({ method, url, headers: init?.headers, body }, table, uid);
    // `at` stays as this device saw it (it is shown, and fills `created_at`); only the guard is corrected.
    if (clockSkew()) entry.guardAt = new Date(Date.parse(entry.at) + clockSkew()).toISOString();
    return (await enqueueWriteLocked(entry, d.lock)) ? queuedResponse(entry) : d.base(input, init);
  };
}
