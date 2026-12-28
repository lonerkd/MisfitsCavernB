import { describe, expect, it, vi } from 'vitest';
import { discordIdsFrom, postFromDiscord, reasonText, recordDiscordChannel, resolveFromDiscord } from './lounge';

const db = (data: unknown, error: unknown = null) => ({ rpc: vi.fn(async () => ({ data, error })) });

describe('postFromDiscord', () => {
  it('asks the database to post as the linked person', async () => {
    const d = db({ ok: true, user_id: 'u1', channel_id: 'c1', channel_name: 'general', message_id: 'm1' });
    expect(await postFromDiscord(d as never, '100001', '200001', 'hi')).toEqual({ ok: true, userId: 'u1', channelId: 'c1', channelName: 'general', messageId: 'm1' });
    expect(d.rpc).toHaveBeenCalledWith('discord_post', { p_discord_user: '100001', p_discord_channel: '200001', p_content: 'hi' });
  });

  it('passes on why not, and reads an error or an odd answer as a failure', async () => {
    expect(await postFromDiscord(db({ ok: false, reason: 'forbidden', channel_name: 'leads' }) as never, '1', '2', 'x')).toEqual({ ok: false, reason: 'forbidden', channelName: 'leads' });
    expect(await postFromDiscord(db(null, { message: 'x' }) as never, '1', '2', 'x')).toEqual({ ok: false, reason: 'failed' });
    expect(await postFromDiscord(db({ ok: false, reason: 'something-new' }) as never, '1', '2', 'x')).toMatchObject({ ok: false, reason: 'failed' });
  });
});

describe('resolveFromDiscord', () => {
  it('asks who and where without posting', async () => {
    const d = db({ ok: true, user_id: 'u1', channel_id: 'c1', channel_name: 'general' });
    expect((await resolveFromDiscord(d as never, '1', '2')).ok).toBe(true);
    expect(d.rpc).toHaveBeenCalledWith('discord_resolve', { p_discord_user: '1', p_discord_channel: '2' });
  });
});

describe('reasonText', () => {
  it('tells the person what to do next', () => {
    expect(reasonText('not-linked')).toContain('/link');
    expect(reasonText('no-channel')).toContain('Discord bridge');
    expect(reasonText('forbidden', 'leads')).toBe('You can’t post in #leads in the Lounge.');
  });
});

describe('discordIdsFrom', () => {
  it('reads Discord ids only when they look like Discord ids', () => {
    expect(discordIdsFrom({ channel_id: '200001', guild_id: '300001' })).toEqual({ channelId: '200001', guildId: '300001' });
    expect(discordIdsFrom({ channel_id: '200001' })).toEqual({ channelId: '200001', guildId: null });
    expect(discordIdsFrom({ channel_id: 'x' })).toBeNull();
    expect(discordIdsFrom(null)).toBeNull();
  });
});

describe('recordDiscordChannel', () => {
  const admin = (others: unknown[]) => {
    const updates: unknown[] = [];
    const chain = (result: unknown) => {
      const c: Record<string, unknown> = {};
      for (const k of ['select', 'eq', 'neq', 'is', 'limit']) c[k] = () => c;
      c.then = (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok);
      return c;
    };
    return {
      updates,
      from: () => ({
        select: () => chain({ data: others, error: null }),
        update: (u: unknown) => { updates.push(u); return chain({ error: null }); },
      }),
    };
  };

  it('saves the Discord channel when no other Lounge channel has it', async () => {
    const a = admin([]);
    expect(await recordDiscordChannel(a as never, 'c1', { channelId: '200001', guildId: null })).toBe('recorded');
    expect(a.updates).toEqual([{ discord_channel_id: '200001', discord_guild_id: null }]);
  });

  it('leaves a Discord channel with the Lounge channel that has it', async () => {
    const a = admin([{ channel_id: 'c0' }]);
    expect(await recordDiscordChannel(a as never, 'c1', { channelId: '200001', guildId: null })).toBe('taken');
    expect(a.updates).toEqual([]);
  });
});
