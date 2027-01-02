import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { addItems, forgetLegacyBefore } from '@/lib/api/handlers/intake';
import { unfurlIntake } from '@/lib/api/handlers/unfurl';
import { type Principal } from '@/lib/api/principal';
import type { LinkResult } from '@/lib/integrations/link-details';
import { createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// The kept link's unfurl (BACKLOG 3.88, build pack slice 6): fetched once, stored in the row's own meta, never twice, and
// only by the people who can see the row. The handler runs with each persona's own client, so RLS, the scope and the meter decide.
vi.setConfig({ testTimeout: 60_000 }); // the first call on a fresh local stack can be slow
let cast: Cast;
let projectId: string;
let db: pg.Client;

const me = (p: Persona): Principal => ({ kind: 'person', userId: p.id });
const uniq = (s: string) => `${s} ${Date.now()} ${Math.random()}`;
const page = (title: string): LinkResult => ({ type: 'page', details: { title, site: 'Example', image: 'https://example.com/i.png' } } as unknown as LinkResult);
const keepLink = async (p: Persona) => {
  const r = await addItems(p.client, me(p), projectId, JSON.stringify({ items: [`https://example.com/${uniq('a')}`.replace(/\s/g, '-')], source: 'paste' }));
  return (r.added[0] ?? r.repeats[0]).id;
};
const unfurl = (p: Persona, id: string, linkDetails: (url: string) => Promise<LinkResult>, body: unknown = {}, pid = projectId) =>
  unfurlIntake(p.client, me(p), pid, id, body, { linkDetails });
async function refused(p: Promise<unknown>): Promise<ApiError> {
  try { await p; } catch (e) { if (e instanceof ApiError) return e; throw e; }
  throw new Error('expected a refusal');
}

beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Unfurl'));
  forgetLegacyBefore();
});
afterEach(async () => {
  await db.query(`delete from internal.api_meter where principal = any($1)`, [[cast.sam, cast.jordan, cast.riley].map((p) => `u:${p.id}`)]);
});
afterAll(async () => {
  await destroyCast(cast);
  await db.end();
});

describe('unfurling a kept link', () => {
  it('fetches once, stores the meta on the row, and answers the second call from the row', async () => {
    const id = await keepLink(cast.sam);
    const fetcher = vi.fn(async () => page('A kept page'));
    const first = await unfurl(cast.sam, id, fetcher);
    expect(first.cached).toBe(false);
    expect(first.meta).toMatchObject({ title: 'A kept page', site: 'Example', kind: 'page' });
    const stored = await db.query(`select meta from public.intake_items where id = $1`, [id]);
    expect(stored.rows[0].meta).toMatchObject({ title: 'A kept page' });
    const second = await unfurl(cast.sam, id, fetcher);
    expect(second.cached).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('keeps a link that told us nothing as a failure and never fetches it again', async () => {
    const id = await keepLink(cast.sam);
    const fetcher = vi.fn(async () => ({ type: 'none' }) as LinkResult);
    expect((await unfurl(cast.sam, id, fetcher)).meta).toHaveProperty('failed_at');
    expect((await unfurl(cast.sam, id, fetcher)).cached).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('counts a fetch that throws as a failure instead of a crash', async () => {
    const id = await keepLink(cast.sam);
    const r = await unfurl(cast.sam, id, async () => { throw new Error('boom'); });
    expect(r.meta).toHaveProperty('failed_at');
  });

  it('spends four calls and one write from the meter', async () => {
    const id = await keepLink(cast.sam);
    const spent = async () => (await db.query(`select coalesce(sum(calls), 0)::int c, coalesce(sum(writes), 0)::int w from internal.api_meter where principal = $1`, [`u:${cast.sam.id}`])).rows[0];
    const before = await spent();
    await unfurl(cast.sam, id, async () => page('x'));
    const after = await spent();
    expect(after.c - before.c).toBe(4);
    expect(after.w - before.w).toBe(1);
  });

  it('refuses a body with fields, a note that is not a link, and a row of another project', async () => {
    const id = await keepLink(cast.sam);
    expect((await refused(unfurl(cast.sam, id, async () => page('x'), { url: 'https://evil.example' }))).code).toBe('invalid');
    const note = (await addItems(cast.sam.client, me(cast.sam), projectId, JSON.stringify({ items: [uniq('just a thought')], source: 'paste' })));
    const noteId = (note.added[0] ?? note.repeats[0]).id;
    const err = await refused(unfurl(cast.sam, noteId, async () => page('x')));
    expect(err.code).toBe('invalid');
    expect((await refused(unfurl(cast.sam, id, async () => page('x'), {}, '00000000-0000-4000-8000-000000000000'))).code).toBe('not_found');
  });

  it('shows the row only to its keeper: crew and an outsider get not found and nothing is fetched', async () => {
    const id = await keepLink(cast.sam);
    const fetcher = vi.fn(async () => page('x'));
    expect((await refused(unfurl(cast.jordan, id, fetcher))).code).toBe('not_found');
    expect((await refused(unfurl(cast.riley, id, fetcher))).code).toBe('not_found');
    expect(fetcher).not.toHaveBeenCalled();
    const stored = await db.query(`select meta from public.intake_items where id = $1`, [id]);
    expect(stored.rows[0].meta).not.toHaveProperty('fetched_at');
  });

  it('stops a slow fetch at its budget and records a failure', async () => {
    const id = await keepLink(cast.sam);
    const r = await unfurlIntake(cast.sam.client, me(cast.sam), projectId, id, {}, {
      linkDetails: () => new Promise<LinkResult>((resolve) => setTimeout(() => resolve(page('late')), 500)),
      budgetMs: 20,
    });
    expect(r.meta).toHaveProperty('failed_at');
  });
});
