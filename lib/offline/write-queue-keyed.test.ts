// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { STALE_MESSAGE, enqueueWrite, flushWrites, partlyStale, replayWrite, type QueuedWrite, type ReplayFetch } from './write-queue';

// Upserts matched on columns other than `id` (production records: project, kind, item), BACKLOG 3.65.
const BASE = 'https://p.supabase.co/rest/v1';
const OLDER = '2020-01-01T00:00:00.000Z';
const AT = '2021-01-01T00:00:00.000Z';
const NEWER = '2022-01-01T00:00:00.000Z';
const KEY = 'on_conflict=project_id%2Ckind%2Citem_id';
beforeEach(() => localStorage.clear());

type Row = { project_id: string; kind: string; item_id: string; title: string; updated_at: string };
const row = (item_id: string, title: string, updated_at = OLDER): Row => ({ project_id: 'p1', kind: 'gear', item_id, title, updated_at });
const unquote = (v: string) => (v.startsWith('"') ? v.slice(1, -1).replace(/\\(.)/g, '$1') : v);
const listOf = (v: string) => (v.slice(4, -1).match(/"(?:\\.|[^"\\])*"|[^,]+/g) ?? []).map(unquote);

/** Enough of PostgREST: eq / in / lte filters, and an upsert that bumps `updated_at` as the trigger does. */
function server(start: Row[]) {
  let rows = start.map((r) => ({ ...r }));
  const sent: string[][] = [];
  const matching = (url: string) => {
    const q = [...new URL(url).searchParams].filter(([k]) => !['select', 'on_conflict', 'columns'].includes(k));
    return rows.filter((r) => q.every(([k, v]) => {
      const have = String(r[k as keyof Row]);
      if (v.startsWith('eq.')) return have === v.slice(3);
      if (v.startsWith('in.')) return listOf(v).includes(have);
      if (v.startsWith('lte.')) return Date.parse(have) <= Date.parse(v.slice(4));
      return false;
    }));
  };
  const call: ReplayFetch = async (url, method, _headers, body) => {
    if (method === 'GET') return new Response(JSON.stringify(matching(url)), { status: 200 });
    if (method === 'DELETE') {
      const gone = matching(url);
      rows = rows.filter((r) => !gone.includes(r));
      return new Response(JSON.stringify(gone), { status: 200 });
    }
    const parsed = JSON.parse(body ?? '[]') as Row | Row[];
    const list = Array.isArray(parsed) ? parsed : [parsed];
    sent.push(list.map((r) => r.item_id));
    for (const r of list) rows = [...rows.filter((x) => !(x.project_id === r.project_id && x.kind === r.kind && x.item_id === r.item_id)), { ...r, updated_at: new Date().toISOString() }];
    return new Response(null, { status: 201 });
  };
  return { call, sent, titles: () => Object.fromEntries(rows.map((r) => [r.item_id, r.title])) };
}

const write = (id: string, items: { item_id: string; title: string }[]): QueuedWrite => ({
  id, userId: 'u1', at: AT, method: 'POST', url: `${BASE}/production_records?${KEY}`, table: 'production_records',
  headers: { prefer: 'resolution=merge-duplicates' },
  body: JSON.stringify(items.map((i) => ({ project_id: 'p1', kind: 'gear', ...i }))),
});

describe('an upsert matched on other columns', () => {
  it('leaves out the records changed online and sends the rest', async () => {
    const s = server([row('a', 'online', NEWER), row('b', 'before')]);
    expect(await replayWrite(write('w', [{ item_id: 'a', title: 'mine' }, { item_id: 'b', title: 'mine' }, { item_id: 'c', title: 'new' }]), s.call))
      .toEqual({ kind: 'sent', skipped: partlyStale(1) });
    expect(s.titles()).toEqual({ a: 'online', b: 'mine', c: 'new' });
  });

  it('refuses a single record that is newer online', async () => {
    const s = server([row('a', 'online', NEWER)]);
    expect(await replayWrite(write('w', [{ item_id: 'a', title: 'mine' }]), s.call)).toEqual({ kind: 'refused', message: STALE_MESSAGE });
    expect(s.titles()).toEqual({ a: 'online' });
  });

  it('still guards the records it names when another row lacks a key column, and sends that row as it is', async () => {
    const s = server([row('a', 'online', NEWER), row('b', 'before')]);
    const e = write('w', [{ item_id: 'a', title: 'mine' }, { item_id: 'b', title: 'mine' }]);
    const loose = { project_id: 'p1', title: 'no key' };
    const mixed = { ...e, body: JSON.stringify([...JSON.parse(e.body ?? '[]'), loose]) };
    expect(await replayWrite(mixed, s.call)).toEqual({ kind: 'sent', skipped: partlyStale(1) });
    expect(s.sent).toEqual([['b', undefined]]);
    expect(s.titles().a).toBe('online');
  });

  it('matches a whole key, not each column on its own, and quotes values that hold commas', async () => {
    const s = server([row('a,1', 'before'), { ...row('b', 'online', NEWER), kind: 'comms' }]);
    expect(await replayWrite(write('w', [{ item_id: 'a,1', title: 'mine' }, { item_id: 'b', title: 'mine' }]), s.call)).toEqual({ kind: 'sent' });
    expect(s.sent).toEqual([['a,1', 'b']]);
  });
});

describe('a chain of offline changes to one record', () => {
  const flush = (s: ReturnType<typeof server>) => flushWrites('u1', (e) => replayWrite(e, s.call));

  it('a second edit is not stale against the first', async () => {
    const s = server([row('a', 'before')]);
    enqueueWrite(write('1', [{ item_id: 'a', title: 'one' }]));
    enqueueWrite(write('2', [{ item_id: 'a', title: 'two' }]));
    expect((await flush(s)).refused).toEqual([]);
    expect(s.titles()).toEqual({ a: 'two' });
  });

  it('a delete after an edit goes through', async () => {
    const s = server([row('a', 'before')]);
    enqueueWrite(write('1', [{ item_id: 'a', title: 'one' }]));
    enqueueWrite({
      id: '2', userId: 'u1', at: AT, method: 'DELETE', table: 'production_records', headers: {}, body: null,
      url: `${BASE}/production_records?project_id=eq.p1&kind=eq.gear&item_id=in.%28a%29`,
    });
    expect((await flush(s)).refused).toEqual([]);
    expect(s.titles()).toEqual({});
  });
});
