// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_RETRY_BYTES, NOTHING_CHANGED, chainKeys, STALE_MESSAGE, WRITES_RETRY_EVENT, reapplyRefused, partlyStale, createQueuedFetch, dismissRefused, enqueueWrite, enqueueWriteLocked, flushWrites, guardedUrl, judge, keptHeaders, loadRefused, loadWrites, makeEntry, queuedResponse, queueableTable, replayWrite, sendHeaders,
  type QueueLock, type QueuedWrite, type ReplayFetch, type SendOutcome,
} from './write-queue';

const BASE = 'https://p.supabase.co/rest/v1';
beforeEach(() => localStorage.clear());

const mk = (over: Partial<QueuedWrite> = {}): QueuedWrite => ({ id: 'w1', userId: 'u1', at: 't', method: 'POST', url: `${BASE}/notes`, headers: {}, body: '{"a":1}', table: 'notes', ...over });

describe('what is queued', () => {
  it('table writes only: not reads, RPC, other paths or nested paths', () => {
    expect(queueableTable('POST', `${BASE}/notes`, BASE)).toBe('notes');
    expect(queueableTable('PATCH', `${BASE}/notes?id=eq.1`, BASE)).toBe('notes');
    expect(queueableTable('DELETE', `${BASE}/notes?id=eq.1`, BASE)).toBe('notes');
    expect(queueableTable('GET', `${BASE}/notes`, BASE)).toBeNull();
    expect(queueableTable('POST', `${BASE}/rpc/do_thing`, BASE)).toBeNull();
    expect(queueableTable('POST', `${BASE}/rpc/set_arc_positions`, BASE)).toBe('rpc/set_arc_positions');
    expect(queueableTable('POST', `${BASE}/rpc/set_my_ui_prefs`, BASE)).toBe('rpc/set_my_ui_prefs');
    expect(queueableTable('POST', `${BASE}/rpc/patch_project_settings`, BASE)).toBe('rpc/patch_project_settings');
    // Replayed later it would mark messages read that arrived while offline and were never seen.
    expect(queueableTable('POST', `${BASE}/rpc/mark_lounge_read`, BASE)).toBeNull();
    expect(queueableTable('POST', 'https://p.supabase.co/auth/v1/token', BASE)).toBeNull();
    expect(queueableTable('POST', `${BASE}/a/b`, BASE)).toBeNull();
  });

  it('keeps only the headers the call needs and never credentials', () => {
    expect(keptHeaders({ Authorization: 'Bearer x', apikey: 'k', Prefer: 'return=minimal', 'Content-Type': 'application/json', 'X-Client-Info': 'a' }))
      .toEqual({ prefer: 'return=minimal', 'content-type': 'application/json' });
    expect(keptHeaders(new Headers({ Accept: 'application/json', apikey: 'k' }))).toEqual({ accept: 'application/json' });
  });

  it('gives an insert that wants its row back an id, and leaves one that has an id alone', () => {
    const ids = ['row', 'entry'];
    const a = makeEntry({ method: 'POST', url: `${BASE}/notes`, headers: { Prefer: 'return=representation' }, body: '{"title":"x"}' }, 'notes', 'u1', new Date(0), () => ids.shift()!);
    expect(JSON.parse(a.body!)).toEqual({ id: 'row', title: 'x' });
    const b = makeEntry({ method: 'POST', url: `${BASE}/notes`, headers: { Prefer: 'return=representation' }, body: '[{"id":"mine","t":1},{"t":2}]' }, 'notes', 'u1', new Date(0), () => 'gen');
    expect(JSON.parse(b.body!)).toEqual([{ id: 'mine', t: 1 }, { id: 'gen', t: 2 }]);
    const c = makeEntry({ method: 'POST', url: `${BASE}/notes`, headers: { Prefer: 'return=minimal' }, body: '{"t":1}' }, 'notes', 'u1');
    expect(JSON.parse(c.body!)).toEqual({ t: 1 });
  });

  it('invents no id for a write selecting named columns without one (a composite-key table may have no id column)', () => {
    const a = makeEntry(
      { method: 'POST', url: `${BASE}/crew_capability_overrides?select=capability`, headers: { Prefer: 'return=representation,resolution=merge-duplicates' }, body: '{"project_id":"p","user_id":"u","capability":"casting.decide"}' },
      'crew_capability_overrides', 'u1', new Date(0), () => 'gen',
    );
    expect(JSON.parse(a.body!)).toEqual({ project_id: 'p', user_id: 'u', capability: 'casting.decide' });
    const b = makeEntry(
      { method: 'POST', url: `${BASE}/notes?select=id,title`, headers: { Prefer: 'return=representation' }, body: '{"title":"x"}' },
      'notes', 'u1', new Date(0), () => 'gen',
    );
    expect(JSON.parse(b.body!)).toEqual({ id: 'gen', title: 'x' });
  });
});

describe('the answer given while it waits', () => {
  it('says created or no content when no row is wanted', () => {
    expect(queuedResponse(mk()).status).toBe(201);
    expect(queuedResponse(mk({ method: 'PATCH' })).status).toBe(204);
    expect(queuedResponse(mk({ method: 'DELETE' })).status).toBe(204);
    expect(queuedResponse(mk()).headers.get('x-mc-queued')).toBe('1');
  });
  it('returns the row (or rows) when the caller asked for it', async () => {
    const rows = queuedResponse(mk({ headers: { prefer: 'return=representation' }, body: '{"id":"r","a":1}' }));
    expect(await rows.json()).toEqual([{ id: 'r', a: 1, created_at: 't' }]);
    const one = queuedResponse(mk({ headers: { prefer: 'return=representation', accept: 'application/vnd.pgrst.object+json' }, body: '{"id":"r"}' }));
    expect(await one.json()).toEqual({ id: 'r', created_at: 't' });
  });
  it('answers an update with the row it was aimed at, so the caller can file it by id', async () => {
    const res = queuedResponse(mk({
      method: 'PATCH', url: `${BASE}/cuts?id=eq.cut-1`,
      headers: { prefer: 'return=representation', accept: 'application/vnd.pgrst.object+json' }, body: '{"locked_at":"now"}',
    }));
    expect(await res.json()).toEqual({ id: 'cut-1', locked_at: 'now' });
  });
  it('answers a delete with the row it removed, not an empty list that reads as nothing changed', async () => {
    const res = queuedResponse(mk({
      method: 'DELETE', url: `${BASE}/casting_tape_submissions?id=eq.tape-1`,
      headers: { prefer: 'return=representation' }, body: null,
    }));
    expect(await res.json()).toEqual([{ id: 'tape-1' }]);
  });
});

describe('the fetch the client uses', () => {
  const base = vi.fn(async () => new Response('real'));
  const make = (online: boolean, uid: string | null = 'u1') => createQueuedFetch({ base: base as unknown as typeof fetch, restBase: BASE, online: () => online, userId: async () => uid });
  beforeEach(() => base.mockClear());

  it('passes everything through while online', async () => {
    await make(true)(`${BASE}/notes`, { method: 'POST', body: '{}' });
    expect(base).toHaveBeenCalledTimes(1);
    expect(loadWrites('u1')).toEqual([]);
  });
  it('keeps a table write made offline and answers as if it went through', async () => {
    const res = await make(false)(`${BASE}/notes`, { method: 'POST', body: '{"a":1}', headers: { Authorization: 'Bearer x' } });
    expect(res.status).toBe(201);
    expect(base).not.toHaveBeenCalled();
    const q = loadWrites('u1');
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ table: 'notes', method: 'POST', userId: 'u1' });
    expect(q[0].headers.authorization).toBeUndefined();
  });
  it('lets reads, RPC and signed-out writes fail as they did', async () => {
    const f = make(false);
    await f(`${BASE}/notes`);
    await f(`${BASE}/rpc/x`, { method: 'POST', body: '{}' });
    await make(false, null)(`${BASE}/notes`, { method: 'POST', body: '{}' });
    expect(base).toHaveBeenCalledTimes(3);
    expect(loadWrites('u1')).toEqual([]);
  });
});

describe('sending the queue', () => {
  const fill = () => { enqueueWrite(mk({ id: 'a' })); enqueueWrite(mk({ id: 'b', method: 'PATCH' })); enqueueWrite(mk({ id: 'c', method: 'DELETE' })); };

  it('sends in order and empties the queue', async () => {
    fill();
    const seen: string[] = [];
    const r = await flushWrites('u1', async (e) => { seen.push(e.id); return { kind: 'sent' }; });
    expect(seen).toEqual(['a', 'b', 'c']);
    expect(r).toMatchObject({ sent: 3, left: 0, stopped: null });
    expect(loadWrites('u1')).toEqual([]);
  });
  it('stops where the connection drops and keeps the rest', async () => {
    fill();
    let n = 0;
    const r = await flushWrites('u1', async () => (++n === 2 ? { kind: 'network' } : { kind: 'sent' }));
    expect(r).toMatchObject({ sent: 1, left: 2, stopped: 'network' });
    expect(loadWrites('u1').map((w) => w.id)).toEqual(['b', 'c']);
  });
  it('drops what the server refuses, records it and goes on', async () => {
    fill();
    const r = await flushWrites('u1', async (e): Promise<SendOutcome> => (e.id === 'b' ? { kind: 'refused', message: 'not allowed' } : { kind: 'sent' }));
    expect(r.sent).toBe(2);
    expect(r.refused).toEqual([{ at: 't', table: 'notes', method: 'PATCH', message: 'not allowed' }]);
    expect(loadRefused('u1')).toHaveLength(1);
    expect(loadWrites('u1')).toEqual([]);
  });
  it('keeps one account\'s queue away from another', async () => {
    enqueueWrite(mk({ id: 'x', userId: 'u2' }));
    expect(loadWrites('u1')).toEqual([]);
    expect(loadWrites('u2')).toHaveLength(1);
  });
  it('refuses to grow past the cap', () => {
    expect(enqueueWrite(mk({ body: 'x'.repeat(2_600_000) }))).toBe(false);
  });
});

describe('judging an answer', () => {
  const res = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });
  it('counts ok and an already-written duplicate as sent, an expired sign-in as a stop, the rest as refused', async () => {
    expect(await judge(res(201))).toEqual({ kind: 'sent' });
    expect(await judge(res(409, { code: '23505', message: 'dup' }))).toEqual({ kind: 'sent' });
    expect(await judge(res(401))).toEqual({ kind: 'auth' });
    expect(await judge(res(403, { message: 'new row violates row-level security policy' }))).toEqual({ kind: 'refused', message: 'new row violates row-level security policy' });
    expect(await judge(res(400, { message: 'bad column' }))).toEqual({ kind: 'refused', message: 'bad column' });
  });
  it('keeps the write queued when the server did not really answer (timeout, rate limit, server error)', async () => {
    expect(await judge(res(500))).toEqual({ kind: 'network' });
    expect(await judge(res(503))).toEqual({ kind: 'network' });
    expect(await judge(res(429))).toEqual({ kind: 'network' });
    expect(await judge(res(408))).toEqual({ kind: 'network' });
  });
});

describe('an allowed RPC save', () => {
  it('is answered with no content, like a function that returns nothing', () => {
    expect(queuedResponse(mk({ table: 'rpc/set_paper_edit', url: `${BASE}/rpc/set_paper_edit` })).status).toBe(204);
  });
});

describe('a write that changed nothing', () => {
  it('asks an update or delete for its rows, keeping any Prefer it had', () => {
    expect(sendHeaders({ method: 'PATCH', headers: {} }).prefer).toBe('return=representation');
    expect(sendHeaders({ method: 'DELETE', headers: { prefer: 'count=exact' } }).prefer).toBe('count=exact,return=representation');
    expect(sendHeaders({ method: 'PATCH', headers: { prefer: 'return=minimal' } }).prefer).toBe('return=minimal');
    expect(sendHeaders({ method: 'POST', headers: {} }).prefer).toBeUndefined();
  });
  it('refuses an update or delete that touched no row, and accepts one that did', async () => {
    const ok = (rows: unknown) => new Response(JSON.stringify(rows), { status: 200 });
    expect(await judge(ok([]), 'PATCH')).toEqual({ kind: 'refused', message: NOTHING_CHANGED });
    expect(await judge(ok([]), 'DELETE')).toEqual({ kind: 'refused', message: NOTHING_CHANGED });
    expect(await judge(ok([{ id: 1 }]), 'PATCH')).toEqual({ kind: 'sent' });
    expect(await judge(ok([]), 'POST')).toEqual({ kind: 'sent' });
    expect(await judge(new Response(null, { status: 204 }), 'PATCH')).toEqual({ kind: 'sent' });
  });
  it('lets a person dismiss one refused change', async () => {
    enqueueWrite(mk({ id: 'a', method: 'PATCH' }));
    await flushWrites('u1', async () => ({ kind: 'refused', message: 'no' }));
    expect(loadRefused('u1')).toHaveLength(1);
    dismissRefused('u1', 't', 'notes');
    expect(loadRefused('u1')).toEqual([]);
  });
});

describe('a stale replay does not overwrite a newer online change', () => {
  const AT = '2026-12-10T01:00:00.000Z';
  const OLDER = '2026-12-09T23:00:00.000Z';
  const NEWER = '2026-12-10T02:00:00.000Z';

  /** A tiny stand-in for PostgREST over one table: honours id=eq. and updated_at=lte. filters. */
  const server = (rows: Record<string, { updated_at: string | null; title: string }>, hasUpdatedAt = true) => {
    const calls: { url: string; method: string }[] = [];
    const call: ReplayFetch = async (url, method, _headers, body) => {
      calls.push({ url, method });
      const q = new URL(url).searchParams;
      if (!hasUpdatedAt && (q.has('updated_at') || (q.get('select') ?? '').includes('updated_at'))) {
        return new Response(JSON.stringify({ code: '42703', message: 'column notes.updated_at does not exist' }), { status: 400 });
      }
      const id = (q.get('id') ?? '').replace(/^eq\./, '');
      const row = rows[id];
      const lte = q.get('updated_at')?.replace(/^lte\./, '');
      const matches = row && (!lte || (row.updated_at !== null && row.updated_at <= lte));
      if (method === 'GET') return new Response(JSON.stringify(row ? [{ updated_at: row.updated_at }] : []), { status: 200 });
      if (!matches) return new Response(JSON.stringify([]), { status: 200 });
      if (method === 'DELETE') { delete rows[id]; return new Response(JSON.stringify([{ id }]), { status: 200 }); }
      if (body) Object.assign(row, JSON.parse(body));
      return new Response(JSON.stringify([{ id, ...row }]), { status: 200 });
    };
    return { call, calls };
  };
  const patch = (over: Partial<QueuedWrite> = {}) => mk({ method: 'PATCH', url: `${BASE}/notes?id=eq.n1`, at: AT, body: '{"title":"offline"}', ...over });

  it('adds the guard to an edit or delete, and to nothing else', () => {
    expect(guardedUrl(patch())).toBe(`${BASE}/notes?id=eq.n1&updated_at=lte.${encodeURIComponent(AT)}`);
    expect(guardedUrl(mk({ method: 'POST', at: AT }))).toBeNull();
    expect(guardedUrl(patch({ url: `${BASE}/notes?id=eq.n1&updated_at=gt.x` }))).toBeNull();
    expect(guardedUrl(patch({ guardAt: NEWER }))).toContain(encodeURIComponent(NEWER));
  });

  it('refuses the offline edit when the row changed online after it was made, and keeps the newer title', async () => {
    const rows = { n1: { updated_at: NEWER, title: 'online' } };
    const { call } = server(rows);
    expect(await replayWrite(patch(), call)).toEqual({ kind: 'refused', message: STALE_MESSAGE });
    expect(rows.n1.title).toBe('online');
  });

  it('still sends the offline edit when the row has not changed since', async () => {
    const rows = { n1: { updated_at: OLDER, title: 'before' } };
    const { call } = server(rows);
    expect(await replayWrite(patch(), call)).toEqual({ kind: 'sent' });
    expect(rows.n1.title).toBe('offline');
  });

  it('refuses a stale delete, and still says nothing-changed for a row that is gone', async () => {
    const rows = { n1: { updated_at: NEWER, title: 'online' } };
    const { call } = server(rows);
    const del = patch({ method: 'DELETE', body: null });
    expect(await replayWrite(del, call)).toEqual({ kind: 'refused', message: STALE_MESSAGE });
    expect(rows.n1).toBeDefined();
    expect(await replayWrite(patch({ url: `${BASE}/notes?id=eq.gone` }), call))
      .toEqual({ kind: 'refused', message: NOTHING_CHANGED });
  });

  it('sends as before to a table with no updated_at column', async () => {
    const rows = { n1: { updated_at: NEWER, title: 'online' } };
    const { call, calls } = server(rows, false);
    expect(await replayWrite(patch(), call)).toEqual({ kind: 'sent' });
    expect(rows.n1.title).toBe('offline');
    expect(calls.map((c) => c.method)).toEqual(['PATCH', 'PATCH']);
  });

  it('sends when the row has an empty updated_at (the guard cannot see it, so it must not block)', async () => {
    const rows = { n1: { updated_at: null, title: 'before' } };
    const { call } = server(rows);
    expect(await replayWrite(patch(), call)).toEqual({ kind: 'sent' });
    expect(rows.n1.title).toBe('offline');
  });

  it('checks a single-row upsert before sending, and refuses it when the row is newer', async () => {
    const rows = { n1: { updated_at: NEWER, title: 'online' } };
    const { call, calls } = server(rows);
    const upsert = mk({
      method: 'POST', url: `${BASE}/notes`, at: AT,
      headers: { prefer: 'resolution=merge-duplicates,return=representation' }, body: '{"id":"n1","title":"offline"}',
    });
    expect(await replayWrite(upsert, call)).toEqual({ kind: 'refused', message: STALE_MESSAGE });
    expect(rows.n1.title).toBe('online');
    expect(calls.map((c) => c.method)).toEqual(['GET']);
    rows.n1.updated_at = OLDER;
    expect(await replayWrite(upsert, call)).toEqual({ kind: 'sent' });
  });

  it('a guarded send asks for its rows even when the original asked for none, so a stopped write is not read as sent', async () => {
    const rows = { n1: { updated_at: NEWER, title: 'online' } };
    const seen: Record<string, string>[] = [];
    const { call } = server(rows);
    const spy: ReplayFetch = (url, method, headers, body) => { seen.push(headers); return call(url, method, headers, body); };
    expect(await replayWrite(patch({ headers: { prefer: 'return=minimal' } }), spy))
      .toEqual({ kind: 'refused', message: STALE_MESSAGE });
    expect(seen[0].prefer).toBe('return=representation');
  });

  it('a chain of offline edits to one row does not make itself stale', async () => {
    enqueueWrite(patch({ id: 'a', body: '{"title":"one"}' }));
    enqueueWrite(patch({ id: 'b', body: '{"title":"two"}' }));
    const guards: (string | undefined)[] = [];
    const r = await flushWrites('u1', async (e) => { guards.push(e.guardAt); return { kind: 'sent' }; });
    expect(r.sent).toBe(2);
    // The second edit's guard moment was moved past the first send, which bumped the row's updated_at.
    expect(guards[0]).toBeUndefined();
    expect(Date.parse(guards[1]!)).toBeGreaterThan(Date.parse(AT));
  });

  it('the moved guard moment survives a stopped flush, so the retry is not refused as stale', async () => {
    enqueueWrite(patch({ id: 'a' }));
    enqueueWrite(patch({ id: 'b' }));
    let n = 0;
    await flushWrites('u1', async () => (++n === 1 ? { kind: 'sent' } : { kind: 'network' }));
    const [left] = loadWrites('u1');
    expect(left.id).toBe('b');
    expect(Date.parse(left.guardAt!)).toBeGreaterThan(Date.parse(AT));
  });
});

describe('a multi-row change that is partly stale (BACKLOG 3.65, offline queue (4))', () => {
  const AT = '2026-12-10T01:00:00.000Z';
  const OLDER = '2026-12-09T23:00:00.000Z';
  const NEWER = '2026-12-10T02:00:00.000Z';
  /** PostgREST over one table, filtered by script_id=eq. and updated_at=lte. */
  const server = (rows: { id: string; script_id: string; updated_at: string | null; done: boolean }[]) => {
    const call: ReplayFetch = async (url, method, _headers, body) => {
      const q = new URL(url).searchParams;
      const script = (q.get('script_id') ?? '').replace(/^eq\./, '');
      const lte = q.get('updated_at')?.replace(/^lte\./, '');
      const hit = rows.filter((r) => r.script_id === script && (!lte || (r.updated_at !== null && r.updated_at <= lte)));
      if (method === 'GET') return new Response(JSON.stringify(hit.map((r) => ({ id: r.id, updated_at: r.updated_at }))), { status: 200 });
      if (method === 'DELETE') {
        for (const r of hit) rows.splice(rows.indexOf(r), 1);
        return new Response(JSON.stringify(hit), { status: 200 });
      }
      for (const r of hit) Object.assign(r, JSON.parse(body ?? '{}'), { updated_at: '2026-12-10T03:00:00.000Z' });
      return new Response(JSON.stringify(hit), { status: 200 });
    };
    return call;
  };
  const many = (method: 'PATCH' | 'DELETE') => mk({ method, url: `${BASE}/tasks?script_id=eq.s1`, at: AT, body: method === 'PATCH' ? '{"done":true}' : null });

  it('an edit that left a newer row alone is sent, and says how many it left', async () => {
    const rows = [
      { id: 't1', script_id: 's1', updated_at: OLDER, done: false },
      { id: 't2', script_id: 's1', updated_at: NEWER, done: false },
    ];
    expect(await replayWrite(many('PATCH'), server(rows))).toEqual({ kind: 'sent', skipped: partlyStale(1) });
    expect(rows.find((r) => r.id === 't1')!.done).toBe(true);
    expect(rows.find((r) => r.id === 't2')!.done).toBe(false);
  });

  it('a delete that left newer rows says so; one that reached every row says nothing more', async () => {
    const rows = [
      { id: 't1', script_id: 's1', updated_at: OLDER, done: false },
      { id: 't2', script_id: 's1', updated_at: NEWER, done: false },
      { id: 't3', script_id: 's1', updated_at: NEWER, done: false },
    ];
    expect(await replayWrite(many('DELETE'), server(rows))).toEqual({ kind: 'sent', skipped: partlyStale(2) });
    expect(rows.map((r) => r.id)).toEqual(['t2', 't3']);
    const fresh = [{ id: 'a', script_id: 's1', updated_at: OLDER, done: false }, { id: 'b', script_id: 's1', updated_at: OLDER, done: false }];
    expect(await replayWrite(many('DELETE'), server(fresh))).toEqual({ kind: 'sent' });
  });

  it('a multi-row upsert leaves out the rows changed online and sends the rest; all of them newer is refused', async () => {
    const rows: Record<string, { updated_at: string | null; order: number }> = {
      b1: { updated_at: OLDER, order: 1 }, b2: { updated_at: NEWER, order: 2 }, b3: { updated_at: null, order: 3 },
    };
    const sent: unknown[] = [];
    const call: ReplayFetch = async (url, method, _headers, body) => {
      const q = new URL(url).searchParams;
      if (method === 'GET') {
        const ids = (q.get('id') ?? '').replace(/^in\.\(|\)$/g, '').split(',');
        return new Response(JSON.stringify(ids.filter((id) => rows[id]).map((id) => ({ id, updated_at: rows[id].updated_at }))), { status: 200 });
      }
      const list = JSON.parse(body ?? '[]') as { id: string; order: number }[];
      sent.push(list.map((r) => r.id));
      for (const r of list) rows[r.id] = { updated_at: '2026-12-10T03:00:00.000Z', order: r.order };
      return new Response(null, { status: 201 });
    };
    const reorder = mk({
      method: 'POST', url: `${BASE}/beats`, at: AT, headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ id: 'b1', order: 3 }, { id: 'b2', order: 1 }, { id: 'b3', order: 2 }, { id: 'b4', order: 4 }]),
    });
    expect(await replayWrite(reorder, call)).toEqual({ kind: 'sent', skipped: partlyStale(1) });
    expect(sent).toEqual([['b1', 'b3', 'b4']]);
    expect(rows.b2.order).toBe(2);
    const later = mk({ ...reorder, at: OLDER, body: JSON.stringify([{ id: 'b1', order: 9 }, { id: 'b2', order: 9 }]) });
    expect(await replayWrite(later, call)).toEqual({ kind: 'refused', message: STALE_MESSAGE });
    expect(sent).toHaveLength(1);
  });

  it('an upsert whose rows lack a conflict column is sent as before', async () => {
    const calls: string[] = [];
    const call: ReplayFetch = async (url, method) => { calls.push(method); return new Response(null, { status: 201 }); };
    const e = mk({
      method: 'POST', url: `${BASE}/beats?on_conflict=project_id,slot`, at: AT, headers: { prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify([{ id: 'b1', slot: 1 }, { id: 'b2', slot: 2 }]),
    });
    expect(await replayWrite(e, call)).toEqual({ kind: 'sent' });
    expect(calls).toEqual(['POST']);
  });

  it('a partly stale change counts as sent and is recorded with its words', async () => {
    enqueueWrite(many('PATCH'));
    const r = await flushWrites('u1', async () => ({ kind: 'sent', skipped: partlyStale(3) }));
    expect(r.sent).toBe(1);
    expect(r.refused.map((x) => [x.message, x.partial])).toEqual([[partlyStale(3), true]]);
  });
});

describe('two tabs, one queue', () => {
  /** A shared mutex standing in for the Web Lock both tabs would contend for. */
  const sharedLock = (): QueueLock => {
    let tail: Promise<unknown> = Promise.resolve();
    return (_name, fn) => {
      const run = tail.then(fn, fn);
      tail = run.catch(() => {});
      return run;
    };
  };
  const tick = () => new Promise((r) => setTimeout(r, 5));

  it('two tabs sending at once send each change once, and lose none', async () => {
    const lock = sharedLock();
    enqueueWrite(mk({ id: 'a' })); enqueueWrite(mk({ id: 'b' })); enqueueWrite(mk({ id: 'c' }));
    const sent: string[] = [];
    const send = async (e: QueuedWrite): Promise<SendOutcome> => { await tick(); sent.push(e.id); return { kind: 'sent' }; };
    const [r1, r2] = await Promise.all([flushWrites('u1', send, lock), flushWrites('u1', send, lock)]);
    expect(sent).toEqual(['a', 'b', 'c']);
    expect(r1.sent + r2.sent).toBe(3);
    expect(loadWrites('u1')).toEqual([]);
  });

  it('a change added in one tab while another sends is neither lost nor sent twice', async () => {
    const lock = sharedLock();
    enqueueWrite(mk({ id: 'a' }));
    const sent: string[] = [];
    const send = async (e: QueuedWrite): Promise<SendOutcome> => { await tick(); sent.push(e.id); return { kind: 'sent' }; };
    const flushing = flushWrites('u1', send, lock);
    const adding = enqueueWriteLocked(mk({ id: 'b' }), lock);
    await Promise.all([flushing, adding]);
    expect(sent).toEqual(['a']);
    expect(loadWrites('u1').map((w) => w.id)).toEqual(['b']);
    const r = await flushWrites('u1', send, lock);
    expect(r.sent).toBe(1);
    expect(sent).toEqual(['a', 'b']);
    expect(loadWrites('u1')).toEqual([]);
  });

  it('two tabs adding at once keep both changes', async () => {
    const lock = sharedLock();
    await Promise.all([enqueueWriteLocked(mk({ id: 'a' }), lock), enqueueWriteLocked(mk({ id: 'b' }), lock)]);
    expect(loadWrites('u1').map((w) => w.id).sort()).toEqual(['a', 'b']);
  });
});

describe('"Apply mine" on a change refused because a newer one was kept (owner call, 2026-12-12)', () => {
  const direct: QueueLock = (_name, fn) => fn();
  const edit = mk({ id: 'e1', at: '2026-12-12T09:00:00Z', method: 'PATCH', url: `${BASE}/notes?id=eq.n1`, body: '{"title":"Mine"}' });

  it('a stale refusal keeps what it would have sent; any other refusal keeps nothing', async () => {
    enqueueWrite(edit);
    enqueueWrite(mk({ id: 'e2', method: 'DELETE', url: `${BASE}/notes?id=eq.n2`, body: null }));
    let i = 0;
    await flushWrites('u1', async () => (i++ === 0 ? { kind: 'refused', message: STALE_MESSAGE } : { kind: 'refused', message: 'Locked' }), direct);
    const [stale, locked] = loadRefused('u1');
    expect(stale.retry).toEqual({ method: 'PATCH', url: edit.url, headers: {}, body: '{"title":"Mine"}' });
    expect(locked.retry).toBeUndefined();
  });

  it('a change too big to keep is refused with no copy', async () => {
    enqueueWrite(mk({ ...edit, body: JSON.stringify({ t: 'x'.repeat(MAX_RETRY_BYTES) }) }));
    await flushWrites('u1', async () => ({ kind: 'refused', message: STALE_MESSAGE }), direct);
    expect(loadRefused('u1')[0].retry).toBeUndefined();
  });

  it('puts the change back in the queue guarded from now, leaves the refused list and asks for a send', async () => {
    enqueueWrite(edit);
    await flushWrites('u1', async () => ({ kind: 'refused', message: STALE_MESSAGE }), direct);
    const asked = vi.fn();
    window.addEventListener(WRITES_RETRY_EVENT, asked);
    const before = Date.now();
    expect(await reapplyRefused('u1', edit.at, 'notes', direct)).toBe(true);
    window.removeEventListener(WRITES_RETRY_EVENT, asked);
    const [back] = loadWrites('u1');
    expect(back).toMatchObject({ userId: 'u1', at: edit.at, method: 'PATCH', url: edit.url, body: '{"title":"Mine"}', table: 'notes' });
    expect(Date.parse(back.guardAt!)).toBeGreaterThanOrEqual(before);
    expect(guardedUrl(back)).toContain(`updated_at=lte.${encodeURIComponent(back.guardAt!)}`);
    expect(loadRefused('u1')).toEqual([]);
    expect(asked).toHaveBeenCalledOnce();
  });

  it('does nothing for a refusal that kept no copy', async () => {
    enqueueWrite(edit);
    await flushWrites('u1', async () => ({ kind: 'refused', message: 'Locked' }), direct);
    expect(await reapplyRefused('u1', edit.at, 'notes', direct)).toBe(false);
    expect(loadWrites('u1')).toEqual([]);
    expect(loadRefused('u1')).toHaveLength(1);
  });
});

describe('reorders and batches replayed from the queue (BACKLOG 3.65, offline queue (2))', () => {
  const AT = '2026-12-10T01:00:00.000Z';
  const rpc = (name: string, args: Record<string, unknown>, over: Partial<QueuedWrite> = {}) =>
    mk({ method: 'POST', url: `${BASE}/rpc/${name}`, table: `rpc/${name}`, at: AT, body: JSON.stringify(args), ...over });

  it('a reorder RPC is sent with the moment it was made; refused with PT409 it is stale', async () => {
    const bodies: unknown[] = [];
    const call: ReplayFetch = async (_url, _method, _headers, body) => {
      bodies.push(JSON.parse(body ?? 'null'));
      return new Response(JSON.stringify({ code: 'PT409', message: 'A newer change' }), { status: 409 });
    };
    expect(await replayWrite(rpc('set_paper_edit', { p_project: 'p1', p_line_ids: ['l1'] }), call)).toEqual({ kind: 'refused', message: STALE_MESSAGE });
    expect(bodies).toEqual([{ p_project: 'p1', p_line_ids: ['l1'], p_made_at: AT }]);
  });

  it('a database without p_made_at yet gets the call as it was made', async () => {
    const bodies: unknown[] = [];
    const call: ReplayFetch = async (_url, _method, _headers, body) => {
      bodies.push(JSON.parse(body ?? 'null'));
      return bodies.length === 1
        ? new Response(JSON.stringify({ code: 'PGRST202', message: 'Could not find the function' }), { status: 404 })
        : new Response(null, { status: 204 });
    };
    expect(await replayWrite(rpc('set_arc_positions', { p_ids: ['a1'], p_positions: [0] }), call)).toEqual({ kind: 'sent' });
    expect(bodies).toEqual([{ p_ids: ['a1'], p_positions: [0], p_made_at: AT }, { p_ids: ['a1'], p_positions: [0] }]);
  });

  it('names the keys a send bumps, so a chain of offline changes is not stale against itself', () => {
    expect(chainKeys(rpc('set_arc_positions', { p_ids: ['a1', 'a2'], p_positions: [1, 0] }))).toEqual(['character_arcs:a1', 'character_arcs:a2']);
    expect(chainKeys(rpc('set_paper_edit', { p_project: 'p1', p_line_ids: [] }))).toEqual(['rpc/set_paper_edit:p1']);
    expect(chainKeys(mk({ method: 'POST', url: `${BASE}/beats`, table: 'beats', body: '[{"id":"b1"},{"id":"b2"}]' }))).toEqual(['beats:b1', 'beats:b2']);
    expect(chainKeys(mk({ method: 'PATCH', url: `${BASE}/tasks?select=id&script_id=eq.s1&done=eq.false`, table: 'tasks' })))
      .toEqual(['tasks?done=eq.false&script_id=eq.s1', 'tasks|done=false&script_id=s1']);
    expect(chainKeys(mk({ method: 'PATCH', url: `${BASE}/character_arcs?id=eq.a2`, table: 'character_arcs' }))).toEqual(['character_arcs:a2']);
    expect(chainKeys(mk({ method: 'POST', url: `${BASE}/notes`, body: '{"title":"x"}' }))).toEqual([]);
  });

  it('a send moves the guard of every later change in its chain, and only those', async () => {
    enqueueWrite(rpc('set_arc_positions', { p_ids: ['a1', 'a2'], p_positions: [1, 0] }, { id: 'm1' }));
    enqueueWrite(mk({ id: 'e1', method: 'PATCH', url: `${BASE}/character_arcs?id=eq.a2`, table: 'character_arcs', at: AT, body: '{"label":"x"}' }));
    enqueueWrite(mk({ id: 'e2', method: 'PATCH', url: `${BASE}/character_arcs?id=eq.a9`, table: 'character_arcs', at: AT, body: '{"label":"y"}' }));
    const guards: Record<string, string | undefined> = {};
    await flushWrites('u1', async (e) => { guards[e.id] = e.guardAt; return { kind: 'sent' }; });
    expect(guards.m1).toBeUndefined();
    expect(Date.parse(guards.e1!)).toBeGreaterThan(Date.parse(AT));
    expect(guards.e2).toBeUndefined();
  });
});

describe('patch_project_settings waits offline only while nobody reads its answer (4.13)', () => {
  it('no caller of patchProjectSettings uses what it returns', async () => {
    const { execSync } = await import('node:child_process');
    const hits = execSync("git grep -n 'patchProjectSettings(' -- app components lib ':!*.test.ts' ':!*.test.tsx'", { encoding: 'utf8' })
      .split('\n').filter((l) => l && !l.includes('export async function patchProjectSettings'));
    expect(hits.length).toBeGreaterThan(0);
    // A read of the answer: assigned, destructured, or a .then callback that takes an argument.
    const reads = hits.filter((l) => /=\s*(await\s+)?patchProjectSettings\(|patchProjectSettings\([^)]*\)\.then\(\s*\(?\s*[A-Za-z_{[]/.test(l));
    expect(reads).toEqual([]);
  });
});
