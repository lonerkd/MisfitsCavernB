import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { decodeListCursor } from '@/lib/api/cursor';
import { addItems, listItems, removeItem } from '@/lib/api/handlers/intake';
import { principalFrom, type Principal } from '@/lib/api/principal';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// The intake endpoints (BACKLOG 3.87 + 3.88, slice 2c): the handlers run with each persona's own client, so RLS on
// intake_items and projects, the intake trigger and the API meter decide every answer. No service role anywhere.
let cast: Cast;
let projectId: string;
let pendingProject: string;
let db: pg.Client;

const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const body = (items: unknown[], extra: Record<string, unknown> = {}) => JSON.stringify({ items, ...extra });
const add = (p: Persona, items: unknown[], pid = projectId, extra: Record<string, unknown> = {}) =>
  addItems(p.client, me(p), pid, body(items, extra));
const list = (p: Persona, params = '', pid = projectId) => listItems(p.client, me(p), pid, new URLSearchParams(params));
const uniq = (s: string) => `${s} ${Date.now()} ${Math.random()}`;
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}
// A seeded minute and the take that reads it must fall in the same minute.
async function awayFromMinuteEdge() {
  const sec = new Date().getUTCSeconds();
  if (sec >= 56) await new Promise((r) => setTimeout(r, (61 - sec) * 1000));
}
async function countMine(p: Persona) {
  const r = await db.query(`select count(*)::int as n from public.intake_items where user_id = $1`, [p.id]);
  return r.rows[0].n as number;
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Intake API'));
  const p = await cast.sam.client.from('projects').insert({ title: 'Pending crew', creator_id: cast.sam.id }).select('id').single();
  pendingProject = p.data!.id;
  const crew = await cast.sam.client.from('project_crew').insert({ project_id: pendingProject, user_id: cast.riley.id, craft: 'Gaffer', status: 'pending' });
  expect(crew.error).toBeNull();
});
afterEach(async () => {
  await db.query(`update internal.api_limits set paused = false where paused`);
  await db.query(`delete from internal.api_meter where principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
});
afterAll(async () => {
  await db.query(`update internal.api_limits set paused = false where paused`);
  await destroyCast(cast);
  await db.end();
});

describe('adding intake', () => {
  it('keeps new items, says where each went by its index, and returns ids and dates', async () => {
    const link = `https://example.com/${Date.now()}`;
    const note = uniq('a jotted thought');
    const r = await add(cast.sam, [link, note]);
    expect(r.added.map((a) => a.index)).toEqual([0, 1]);
    expect(r.added[0].key).toMatch(/^ik1:url:/);
    expect(r.added[1].key).toMatch(/^ik1:note:/);
    expect(r).toMatchObject({ repeats: [], too_long: [], skipped: [] });
    const rows = await cast.sam.client.from('intake_items').select('id, source, raw, created_at').in('id', r.added.map((a) => a.id));
    expect(rows.data).toHaveLength(2);
    expect(rows.data!.every((row) => row.source === 'api')).toBe(true);
    expect(rows.data!.find((row) => row.id === r.added[1].id)?.created_at).toBe(r.added[1].kept_at);
  });

  it('sending the same batch again stores nothing and answers every item as a repeat with its first date', async () => {
    const items = [uniq('once'), uniq('twice')];
    const first = await add(cast.sam, items);
    const before = await countMine(cast.sam);
    const again = await add(cast.sam, items);
    expect(again.added).toEqual([]);
    expect(again.repeats).toEqual(first.added);
    expect(await countMine(cast.sam)).toBe(before);
  });

  it('a repeat inside one batch points at the first', async () => {
    const n = uniq('the same');
    const r = await add(cast.sam, [n, `  ${n}  `]);
    expect(r.added).toHaveLength(1);
    expect(r.repeats).toEqual([{ ...r.added[0], index: 1 }]);
  });

  it('too long and empty items do not stop the rest', async () => {
    const r = await add(cast.sam, ['x'.repeat(20001), '   ', uniq('fine')]);
    expect(r.too_long).toEqual([{ index: 0 }]);
    expect(r.skipped).toEqual([{ index: 1, reason: 'empty' }]);
    expect(r.added.map((a) => a.index)).toEqual([2]);
  });

  it('a source from the list is kept; api and mcp are never taken from a body', async () => {
    const r = await add(cast.sam, [uniq('shared')], projectId, { source: 'share' });
    const row = await cast.sam.client.from('intake_items').select('source').eq('id', r.added[0].id).single();
    expect(row.data?.source).toBe('share');
    expect((await refused(add(cast.sam, ['x'], projectId, { source: 'mcp' }))).details).toEqual({ reason: 'bad_source', path: 'source' });
  });

  it('fifty-one items is a 413 and stores nothing', async () => {
    const before = await countMine(cast.sam);
    const e = await refused(add(cast.sam, Array.from({ length: 51 }, (_, i) => uniq(`n${i}`))));
    expect([e.status, e.details]).toEqual([413, { reason: 'items', max: 50, got: 51 }]);
    expect(await countMine(cast.sam)).toBe(before);
  });

  it('an unknown field is a 400 that names it', async () => {
    const e = await refused(add(cast.sam, ['x'], projectId, { tags: ['a'] }));
    expect(e.status).toBe(400);
    expect(e.details).toMatchObject({ reason: 'unknown_field', path: 'tags' });
  });

  it('a bearer token is refused before anything is read; no session is a 401', () => {
    const headers = new Headers({ authorization: 'Bearer abc' });
    const e = (() => { try { principalFrom(headers, cast.sam.id); } catch (x) { return x as ApiError; } })();
    expect([e?.status, e?.details]).toEqual([401, { reason: 'tokens_not_enabled' }]);
    const n = (() => { try { principalFrom(new Headers(), null); } catch (x) { return x as ApiError; } })();
    expect([n?.status, n?.details]).toEqual([401, { reason: 'no_session' }]);
  });

  it('an outsider gets 404 on add, list and delete', async () => {
    const mine = await add(cast.sam, [uniq('Sam only')]);
    expect((await refused(add(cast.riley, ['x']))).status).toBe(404);
    expect((await refused(list(cast.riley))).status).toBe(404);
    expect((await refused(removeItem(cast.riley.client, me(cast.riley), projectId, mine.added[0].id))).status).toBe(404);
    const still = await cast.sam.client.from('intake_items').select('id').eq('id', mine.added[0].id);
    expect(still.data).toHaveLength(1);
  });

  it('pending crew cannot add to the project', async () => {
    const e = await refused(add(cast.riley, [uniq('not yet')], pendingProject));
    expect(e.status).toBe(404);
    expect(await countMine(cast.riley)).toBe(0);
  });

  it('refuses the whole batch at the daily cap and says how many are left', async () => {
    const seeded = await db.query(
      `insert into public.intake_items (project_id, user_id, key, raw)
       select $1, $2, 'ik1:note:' || encode(sha256(convert_to('cap ' || g || ' ' || $3, 'UTF8')), 'hex'), 'cap ' || g
         from generate_series(1, 499 - (select count(*) from public.intake_items where user_id = $2 and created_at > now() - interval '24 hours')) g
       returning id`,
      [projectId, cast.jordan.id, String(Date.now())],
    );
    try {
      const before = await countMine(cast.jordan);
      const e = await refused(add(cast.jordan, [uniq('one'), uniq('two')]));
      expect(e.status).toBe(429);
      expect(e.details).toEqual({ reason: 'daily_cap', cap: 500, remaining_today: 1 });
      expect(await countMine(cast.jordan)).toBe(before);
      expect((await add(cast.jordan, [uniq('last one')])).added).toHaveLength(1);
      expect(seeded.rowCount).toBeGreaterThan(0);
    } finally {
      await db.query(`delete from public.intake_items where user_id = $1`, [cast.jordan.id]);
    }
  });

  it('a meter refusal is a 429 with retry_after, and paused is a 503', async () => {
    await awayFromMinuteEdge();
    await db.query(
      `insert into internal.api_meter (principal, minute, calls) values ($1, date_trunc('minute', now()), 120)
       on conflict (principal, project_id, minute) do update set calls = 120`,
      [`u:${cast.sam.id}`],
    );
    const e = await refused(add(cast.sam, [uniq('late')]));
    expect(e.status).toBe(429);
    expect(e.details).toEqual({ reason: 'minute' });
    expect(e.retryAfter).toBeGreaterThanOrEqual(1);
    await db.query(`update internal.api_limits set paused = true where kind = 'person'`);
    expect((await refused(list(cast.jordan))).status).toBe(503);
  });
});

describe('listing intake', () => {
  it('crew list only their own items', async () => {
    const sam = await add(cast.sam, [uniq('Sam’s')]);
    const jordan = await add(cast.jordan, [uniq('Jordan’s')]);
    const page = await list(cast.jordan, 'state=all&limit=200');
    const ids = page.items.map((i) => i.id);
    expect(ids).toContain(jordan.added[0].id);
    expect(ids).not.toContain(sam.added[0].id);
  });

  it('filters by state and pages newest first with a cursor', async () => {
    const pid = (await cast.sam.client.from('projects').insert({ title: 'Paging', creator_id: cast.sam.id }).select('id').single()).data!.id;
    const made = await add(cast.sam, Array.from({ length: 5 }, (_, i) => uniq(`page ${i}`)), pid);
    const dismissed = made.added[2].id;
    expect((await cast.sam.client.from('intake_items').update({ state: 'dismissed' }).eq('id', dismissed)).error).toBeNull();

    const kept: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await list(cast.sam, `limit=2${cursor ? `&cursor=${cursor}` : ''}`, pid);
      expect(page.items.length).toBeLessThanOrEqual(2);
      kept.push(...page.items.map((i) => i.id));
      cursor = page.next;
    } while (cursor);
    expect(kept).toHaveLength(4);
    expect(kept).not.toContain(dismissed);
    expect(new Set(kept).size).toBe(4);
    const all = await list(cast.sam, 'state=all', pid);
    expect(all.items).toHaveLength(5);
    const times = all.items.map((i) => Date.parse(i.created_at));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect((await list(cast.sam, 'state=dismissed', pid)).items.map((i) => i.id)).toEqual([dismissed]);
    expect(all.items[0]).toMatchObject({ kind: 'note', source: 'api', state: expect.any(String), meta: {}, promoted_item: null });
  });

  it('a page stops at 512 KB with next set', async () => {
    const pid = (await cast.sam.client.from('projects').insert({ title: 'Big page', creator_id: cast.sam.id }).select('id').single()).data!.id;
    const big = Array.from({ length: 30 }, (_, i) => `${i} ${'w'.repeat(19990)}`);
    expect((await add(cast.sam, big, pid)).added).toHaveLength(30);
    const page = await list(cast.sam, 'limit=50', pid);
    expect(page.items.length).toBeGreaterThan(20);
    expect(page.items.length).toBeLessThan(30);
    expect(Buffer.byteLength(JSON.stringify(page.items))).toBeLessThanOrEqual(512 * 1024);
    expect(decodeListCursor(page.next!)).not.toBeNull();
    const rest = await list(cast.sam, `limit=50&cursor=${page.next}`, pid);
    expect(page.items.length + rest.items.length).toBe(30);
    expect(rest.next).toBeNull();
  });

  it('bad query values are 400s that name them', async () => {
    expect((await refused(list(cast.sam, 'state=lost'))).details).toEqual({ reason: 'bad_state', path: 'state' });
    expect((await refused(list(cast.sam, 'limit=0'))).details).toEqual({ reason: 'bad_limit', path: 'limit' });
    expect((await refused(list(cast.sam, 'limit=201'))).details).toEqual({ reason: 'bad_limit', path: 'limit' });
    expect((await refused(list(cast.sam, 'cursor=abc'))).details).toEqual({ reason: 'bad_cursor', path: 'cursor' });
    expect((await refused(list(cast.sam, '', 'not-a-uuid'))).details).toEqual({ reason: 'bad_id', path: 'id' });
  });
});

describe('taking intake back', () => {
  it('is 204 then 404, and frees the words to be kept again', async () => {
    const words = uniq('take back');
    const r = await add(cast.sam, [words]);
    await expect(removeItem(cast.sam.client, me(cast.sam), projectId, r.added[0].id)).resolves.toBeUndefined();
    expect((await refused(removeItem(cast.sam.client, me(cast.sam), projectId, r.added[0].id))).status).toBe(404);
    expect((await add(cast.sam, [words])).added).toHaveLength(1);
  });

  it('crew cannot take back someone else’s item', async () => {
    const r = await add(cast.sam, [uniq('Sam keeps this')]);
    expect((await refused(removeItem(cast.jordan.client, me(cast.jordan), projectId, r.added[0].id))).status).toBe(404);
    expect((await cast.sam.client.from('intake_items').select('id').eq('id', r.added[0].id)).data).toHaveLength(1);
  });
});
