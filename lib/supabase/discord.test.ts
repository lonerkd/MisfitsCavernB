import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createFakeSupabase, type FakeResults } from '@/tests/unit-support/fakeSupabase';
import type { Database } from './database.types';
import { canPostChannel, getChannelWebhookUrl, getUsername, isSuspended } from './discord';

const fake = (r: FakeResults) => {
  const f = createFakeSupabase(r);
  return { f, db: f.client as unknown as SupabaseClient<Database> };
};
const boom = { message: 'nope' };

describe('canPostChannel', () => {
  it('asks the database whether this person may post, not only see', async () => {
    const db = (data: unknown, error: unknown = null) => ({ rpc: vi.fn(async () => ({ data, error })) });
    const yes = db(true);
    expect(await canPostChannel(yes as never, 'c1')).toBe(true);
    expect(yes.rpc).toHaveBeenCalledWith('can_post_channel', { cid: 'c1' });
    expect(await canPostChannel(db(false) as never, 'c1')).toBe(false);
    expect(await canPostChannel(db(true, { message: 'x' }) as never, 'c1')).toBe(false);
  });
});

describe('isSuspended', () => {
  it('refuses a suspended account, and fails closed', async () => {
    expect(await isSuspended(fake({ profiles: { data: { suspended_at: null } } }).db, 'u1')).toBe(false);
    expect(await isSuspended(fake({ profiles: { data: { suspended_at: '2026-12-01T00:00:00Z' } } }).db, 'u1')).toBe(true);
    expect(await isSuspended(fake({ profiles: { data: null, error: boom } }).db, 'u1')).toBe(true);
  });
});

describe('getChannelWebhookUrl', () => {
  it('returns the stored URL', async () => {
    const { db, f } = fake({ discord_integrations: { data: { webhook_url: 'https://discord.com/api/webhooks/1/x' } } });
    expect(await getChannelWebhookUrl(db, 'c1')).toBe('https://discord.com/api/webhooks/1/x');
    expect(f.argsOf('discord_integrations', 'eq')).toEqual([['channel_id', 'c1']]);
  });
  it('is null when none is set or the read fails', async () => {
    expect(await getChannelWebhookUrl(fake({ discord_integrations: { data: null } }).db, 'c1')).toBeNull();
    expect(await getChannelWebhookUrl(fake({ discord_integrations: { data: { webhook_url: 'u' }, error: boom } }).db, 'c1')).toBeNull();
  });
});

describe('getUsername', () => {
  it('returns the username, or null', async () => {
    expect(await getUsername(fake({ profiles: { data: { username: 'sam' } } }).db, 'u1')).toBe('sam');
    expect(await getUsername(fake({ profiles: { data: null } }).db, 'u1')).toBeNull();
  });
});
