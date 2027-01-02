import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createFakeSupabase, type FakeResults } from '@/tests/unit-support/fakeSupabase';
import type { Database } from '@/lib/supabase/database.types';
import { ApiError } from '../errors';
import { unfurlIntake } from './unfurl';
import type { LinkResult } from '@/lib/integrations/link-details';

const PID = '11111111-1111-4111-8111-111111111111';
const ID = '22222222-2222-4222-8222-222222222222';
const me = { kind: 'person' as const, userId: 'u1' };
const now = () => new Date('2026-12-26T10:00:00Z');
const row = (over: object = {}) => ({ id: ID, project_id: PID, key: 'ik1:url:abc', raw: 'https://news.example.com/a', meta: {}, ...over });
const page = { type: 'page' as const, details: { title: 'The Plus 15', description: null, image: null, site: 'City News' } };

const run = (results: FakeResults, linkDetails = vi.fn(async (_url: string): Promise<LinkResult> => page), body: unknown = {}) => {
  const fake = createFakeSupabase(results, { api_take: { data: { allowed: true } } });
  const p = unfurlIntake(fake.client as unknown as SupabaseClient<Database>, me, PID, ID, body, { linkDetails, now });
  return { fake, p, linkDetails };
};
const code = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return e instanceof ApiError ? [e.code, e.details.reason ?? null] : e; } };

describe('unfurlIntake', () => {
  it('fetches once and writes the meta, only where none is stored yet', async () => {
    const { fake, p, linkDetails } = run({ intake_items: [{ data: row() }, { data: [{ meta: {} }] }] });
    expect(await p).toEqual({ meta: { title: 'The Plus 15', site: 'City News', kind: 'page', fetched_at: '2026-12-26T10:00:00.000Z' }, cached: false });
    expect(linkDetails).toHaveBeenCalledWith('https://news.example.com/a');
    expect(fake.argsOf('intake_items', 'filter')).toEqual([['meta->>fetched_at', 'is', null], ['meta->>failed_at', 'is', null]]);
  });

  it('answers a done unfurl from the row and never fetches again', async () => {
    const stored = { title: 'T', fetched_at: 'x' };
    const { p, linkDetails } = run({ intake_items: { data: row({ meta: stored }) } });
    expect(await p).toEqual({ meta: stored, cached: true });
    expect(linkDetails).not.toHaveBeenCalled();
  });

  it('stores a failure so it is not tried again', async () => {
    const { p } = run({ intake_items: [{ data: row() }, { data: [{}] }] }, vi.fn(async (_url: string): Promise<LinkResult> => ({ type: 'none' })));
    expect(await p).toEqual({ meta: { failed_at: '2026-12-26T10:00:00.000Z' }, cached: false });
  });

  it('answers what another tab wrote when it got there first', async () => {
    const theirs = { title: 'Theirs', fetched_at: 'y' };
    const { p } = run({ intake_items: [{ data: row() }, { data: [] }, { data: { meta: theirs } }] });
    expect(await p).toEqual({ meta: theirs, cached: true });
  });

  it('refuses a note, someone else’s or another project’s row, and an unknown field', async () => {
    expect(await code(run({ intake_items: { data: row({ key: 'ik1:note:abc' }) } }).p)).toEqual(['invalid', 'not_a_link']);
    expect(await code(run({ intake_items: { data: null } }).p)).toEqual(['not_found', null]);
    expect(await code(run({ intake_items: { data: row({ project_id: '33333333-3333-4333-8333-333333333333' }) } }).p)).toEqual(['not_found', null]);
    expect(await code(run({ intake_items: { data: row() } }, undefined, { url: 'https://elsewhere' }).p)).toEqual(['invalid', 'unknown_field']);
  });

  it('gives up on a fetch that runs past its budget, as a failure', async () => {
    const fake = createFakeSupabase({ intake_items: [{ data: row() }, { data: [{}] }] }, { api_take: { data: { allowed: true } } });
    const slow = vi.fn(() => new Promise<never>(() => {}));
    const out = await unfurlIntake(fake.client as unknown as SupabaseClient<Database>, me, PID, ID, {}, { linkDetails: slow, now, budgetMs: 10 });
    expect(out.meta).toEqual({ failed_at: '2026-12-26T10:00:00.000Z' });
  });

  it('takes four calls and one write from the meter, and stops on a refusal', async () => {
    const { fake, p } = run({ intake_items: [{ data: row() }, { data: [{}] }] });
    await p;
    expect(fake.argsOf('rpc:api_take', 'rpc')).toEqual([[{ p_project: PID, p_calls: 4, p_bytes: 0, p_writes: 1 }]]);
    const refused = createFakeSupabase({ intake_items: { data: row() } }, { api_take: { data: { allowed: false, reason: 'minute', retry_after: 20 } } });
    const linkDetails = vi.fn();
    expect(await code(unfurlIntake(refused.client as unknown as SupabaseClient<Database>, me, PID, ID, {}, { linkDetails, now }))).toEqual(['rate_limited', 'minute']);
    expect(linkDetails).not.toHaveBeenCalled();
  });
});
