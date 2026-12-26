import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { anonClient, createPersona, destroyCast, type Persona } from './support/personas';

// The API meter (BACKLOG 3.88, slice 2b; migration 20261226140000_api_meter): calls, writes and bytes per person per
// minute and per 24 hours, taken only through public.api_take, which names the caller from the session. Rows are
// seeded as postgres where a test needs a full minute or a full day, so no test makes a hundred calls.
type Take = { allowed: boolean; reason: string | null; retry_after: number | null };
const NONE = '00000000-0000-0000-0000-000000000000';
let sam: Persona;
let jordan: Persona;
let db: pg.Client;

async function take(p: Persona, calls: number, bytes: number, writes: number, project: string | null = null) {
  const r = await p.client.rpc('api_take', { p_project: project as string, p_calls: calls, p_bytes: bytes, p_writes: writes });
  return r;
}
async function seed(p: Persona, cols: { calls?: number; bytes?: number; writes?: number }, ago = "0 minutes") {
  await db.query(
    `insert into internal.api_meter (principal, project_id, minute, calls, bytes, writes)
     values ($1, $2, date_trunc('minute', now() - $3::interval), $4, $5, $6)
     on conflict (principal, project_id, minute) do update
       set calls = internal.api_meter.calls + excluded.calls, bytes = internal.api_meter.bytes + excluded.bytes,
           writes = internal.api_meter.writes + excluded.writes`,
    [`u:${p.id}`, NONE, ago, cols.calls ?? 0, cols.bytes ?? 0, cols.writes ?? 0],
  );
}
async function meterOf(p: Persona) {
  const r = await db.query(
    `select coalesce(sum(calls), 0)::int as calls, coalesce(sum(bytes), 0)::bigint as bytes, coalesce(sum(writes), 0)::int as writes
       from internal.api_meter where principal = $1`,
    [`u:${p.id}`],
  );
  return { calls: r.rows[0].calls as number, bytes: Number(r.rows[0].bytes), writes: r.rows[0].writes as number };
}
// A seeded minute and the take that reads it must fall in the same minute.
async function awayFromMinuteEdge() {
  const s = new Date().getUTCSeconds();
  if (s >= 56) await new Promise((r) => setTimeout(r, (61 - s) * 1000));
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  [sam, jordan] = await Promise.all([createPersona('meter-sam'), createPersona('meter-jordan')]);
});
afterEach(async () => {
  await db.query(`update internal.api_limits set paused = false where paused`);
  await db.query(`delete from internal.api_meter where principal in ($1, $2)`, [`u:${sam.id}`, `u:${jordan.id}`]);
});
afterAll(async () => {
  await db.query(`update internal.api_limits set paused = false where paused`);
  await destroyCast({ sam, jordan });
  await db.end();
});

describe('the API meter', () => {
  it('counts a person’s calls, writes and bytes, under their own name only', async () => {
    const r = await take(sam, 1, 0, 1);
    expect(r.error).toBeNull();
    expect(r.data as Take).toEqual({ allowed: true, reason: null, retry_after: null });
    expect((await take(sam, 0, 2048, 0)).data as Take).toMatchObject({ allowed: true });
    expect(await meterOf(sam)).toEqual({ calls: 1, bytes: 2048, writes: 1 });
    expect(await meterOf(jordan)).toEqual({ calls: 0, bytes: 0, writes: 0 });
  });

  it('keeps calls for a project apart from calls for none', async () => {
    const pid = '11111111-1111-4111-8111-111111111111';
    await take(sam, 1, 0, 0, pid);
    await take(sam, 1, 0, 0);
    const rows = await db.query(`select project_id from internal.api_meter where principal = $1 order by project_id`, [`u:${sam.id}`]);
    expect(rows.rows.map((r) => r.project_id)).toEqual([NONE, pid]);
  });

  it('refuses the 121st call in a minute and says when to come back', async () => {
    await awayFromMinuteEdge();
    await seed(sam, { calls: 120 });
    const r = (await take(sam, 1, 0, 0)).data as Take;
    expect(r).toMatchObject({ allowed: false, reason: 'minute' });
    expect(r.retry_after).toBeGreaterThanOrEqual(1);
    expect(r.retry_after).toBeLessThanOrEqual(60);
    expect((await meterOf(sam)).calls).toBe(120);
  });

  it('refuses the 31st write in a minute', async () => {
    await awayFromMinuteEdge();
    await seed(sam, { calls: 30, writes: 30 });
    expect((await take(sam, 1, 0, 0)).data as Take).toMatchObject({ allowed: true });
    expect((await take(sam, 1, 0, 1)).data as Take).toMatchObject({ allowed: false, reason: 'minute' });
  });

  it('refuses at the day limit and waits at least a minute, until the oldest call is a day old', async () => {
    await seed(sam, { calls: 10000 }, '2 hours');
    const r = (await take(sam, 1, 0, 0)).data as Take;
    expect(r).toMatchObject({ allowed: false, reason: 'day' });
    expect(r.retry_after).toBeGreaterThanOrEqual(60);
    expect(r.retry_after).toBeLessThanOrEqual(22 * 3600 + 60);
  });

  it('refuses calls once a day’s bytes are spent', async () => {
    await seed(sam, { bytes: 104857600 }, '3 hours');
    expect((await take(sam, 1, 0, 0)).data as Take).toMatchObject({ allowed: false, reason: 'day' });
  });

  it('forgets calls older than 24 hours', async () => {
    await seed(sam, { calls: 10000 }, '25 hours');
    expect((await take(sam, 1, 0, 0)).data as Take).toMatchObject({ allowed: true });
  });

  it('always keeps a bytes record, even when the caller is over', async () => {
    await awayFromMinuteEdge();
    await seed(sam, { calls: 120 });
    expect((await take(sam, 0, 700, 0)).data as Take).toMatchObject({ allowed: true });
    expect((await meterOf(sam)).bytes).toBe(700);
  });

  it('a bytes-only take never opens a row of its own, and a zero take records nothing', async () => {
    const counted = '22222222-2222-4222-8222-222222222222';
    await take(sam, 1, 0, 0, counted);
    for (let i = 0; i < 5; i++) {
      const pid = `33333333-3333-4333-8333-33333333333${i}`;
      expect((await take(sam, 0, 100, 0, pid)).data as Take).toMatchObject({ allowed: true });
    }
    expect((await take(sam, 0, 50, 0, counted)).data as Take).toMatchObject({ allowed: true });
    expect((await take(sam, 0, 0, 0, '44444444-4444-4444-8444-444444444444')).data as Take).toMatchObject({ allowed: true });
    const rows = await db.query(
      `select project_id, sum(bytes)::int as bytes from internal.api_meter where principal = $1 group by project_id order by project_id`,
      [`u:${sam.id}`],
    );
    expect(rows.rows).toEqual([{ project_id: NONE, bytes: 500 }, { project_id: counted, bytes: 50 }]);
  });

  it('refuses everyone with paused when the person or global breaker is on', async () => {
    for (const kind of ['person', 'global']) {
      await db.query(`update internal.api_limits set paused = true where kind = $1`, [kind]);
      expect((await take(sam, 1, 0, 0)).data as Take, kind).toEqual({ allowed: false, reason: 'paused', retry_after: null });
      await db.query(`update internal.api_limits set paused = false where kind = $1`, [kind]);
    }
    expect((await take(sam, 1, 0, 0)).data as Take).toMatchObject({ allowed: true });
    expect((await meterOf(sam)).calls).toBe(1);
  });

  it('cannot be called signed out', async () => {
    const r = await anonClient().rpc('api_take', { p_project: NONE, p_calls: 1, p_bytes: 0, p_writes: 0 });
    expect(r.error).not.toBeNull();
    expect(r.data).toBeNull();
  });

  it('lets nobody read or write the meter or the limits directly', async () => {
    for (const sql of [
      'select * from internal.api_meter',
      'select * from internal.api_limits',
      `insert into internal.api_meter (principal, minute) values ('u:${sam.id}', now())`,
      `update internal.api_limits set paused = true`,
    ]) {
      await db.query('begin');
      try {
        await db.query(`set local role authenticated`);
        await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: sam.id, role: 'authenticated' })]);
        await expect(db.query(sql), sql).rejects.toThrow(/permission denied/);
      } finally {
        await db.query('rollback');
      }
    }
    // Nor through the API: the internal schema is not exposed.
    expect((await sam.client.schema('internal' as 'public').from('api_meter' as 'projects').select('*')).error).not.toBeNull();
  });

  it('refuses bad arguments with 22023', async () => {
    for (const [c, b, w] of [[-1, 0, 0], [11, 0, 0], [0, -1, 0], [0, 0, 101], [0, 536870913, 0]]) {
      const r = await take(sam, c, b, w);
      expect(r.error?.code, `${c} ${b} ${w}`).toBe('22023');
    }
    const n = await sam.client.rpc('api_take', { p_project: NONE, p_calls: null as unknown as number, p_bytes: 0, p_writes: 0 });
    expect(n.error?.code).toBe('22023');
    expect(await meterOf(sam)).toEqual({ calls: 0, bytes: 0, writes: 0 });
  });

  it('two takes at once never both pass the last slot', async () => {
    await awayFromMinuteEdge();
    await seed(sam, { calls: 119 });
    const both = await Promise.all([take(sam, 1, 0, 0), take(sam, 1, 0, 0)]);
    const allowed = both.map((r) => (r.data as Take).allowed);
    expect(allowed.filter(Boolean)).toHaveLength(1);
    expect((await meterOf(sam)).calls).toBe(120);
  });
});
