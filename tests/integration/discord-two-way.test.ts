import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';

// Two-way Discord (migration 20261228010000): who is which Discord account
// (discord_links), which Discord channel a webhook posts into, and posting
// into the Lounge from Discord as the linked person, under the Lounge's own
// rules. Sam owns the project, Jordan is confirmed crew, Riley is outside.
let cast: Cast;
let projectId: string;
let channelId: string;
const admin = adminClient();
const stamp = Date.now().toString().slice(-9);
const discord = { sam: `10${stamp}1`, jordan: `10${stamp}2`, riley: `10${stamp}3`, stranger: `10${stamp}4` };
const discordChannel = `20${stamp}1`;

beforeAll(async () => {
  cast = await createCast();
  projectId = (await cast.sam.client.from('projects').insert({ title: 'Wharf', creator_id: cast.sam.id }).select('id').single()).data!.id;
  expect((await cast.sam.client.from('project_crew').insert({ project_id: projectId, user_id: cast.jordan.id, craft: 'Editor', status: 'confirmed' })).error).toBeNull();
  const name = `general-${Date.now().toString(36)}`;
  expect((await cast.sam.client.from('channels').insert({ project_id: projectId, name, created_by: cast.sam.id })).error).toBeNull();
  channelId = (await cast.sam.client.from('channels').select('id').eq('project_id', projectId).eq('name', name).single()).data!.id;
  // A signed-in manager cannot set the Discord channel themselves: it is dropped.
  expect((await cast.sam.client.from('discord_integrations')
    .insert({ channel_id: channelId, webhook_url: 'https://discord.com/api/webhooks/1/x', created_by: cast.sam.id, discord_channel_id: discordChannel } as never)).error).toBeNull();
  for (const who of ['sam', 'jordan', 'riley'] as const) {
    expect((await admin.rpc('discord_link_account', { p_user: cast[who].id, p_discord_user: discord[who] })).error).toBeNull();
  }
});
afterAll(async () => {
  await admin.from('projects').delete().eq('id', projectId);
  await destroyCast(cast);
});

const ids = async () => (await admin.from('discord_integrations').select('discord_channel_id, discord_guild_id').eq('channel_id', channelId).single()).data!;
const post = async (who: string, text = 'From Discord', channel = discordChannel) => {
  const { data, error } = await admin.rpc('discord_post', { p_discord_user: who, p_discord_channel: channel, p_content: text });
  expect(error).toBeNull();
  return data as { ok: boolean; reason?: string; message_id?: string; channel_name?: string };
};

describe('the Discord channel a webhook posts into', () => {
  it('is never set by a signed-in writer', async () => {
    expect((await ids()).discord_channel_id).toBeNull();
  });

  it('cannot be changed by a manager, and is cleared when the webhook is replaced', async () => {
    expect((await admin.from('discord_integrations').update({ discord_channel_id: discordChannel, discord_guild_id: '300000001' }).eq('channel_id', channelId)).error).toBeNull();
    // A client cannot see the row (the URL is a secret), so its update reaches nothing.
    await cast.sam.client.from('discord_integrations').update({ discord_channel_id: '99999' } as never).eq('channel_id', channelId);
    expect((await ids()).discord_channel_id).toBe(discordChannel);
    // Replacing the webhook, as the manage-channel dialog does: remove, then insert.
    expect((await cast.sam.client.rpc('remove_discord_webhook', { cid: channelId })).data).toBe(true);
    expect((await cast.sam.client.from('discord_integrations')
      .insert({ channel_id: channelId, webhook_url: 'https://discord.com/api/webhooks/2/y', created_by: cast.sam.id, discord_channel_id: discordChannel } as never)).error).toBeNull();
    expect(await ids()).toEqual({ discord_channel_id: null, discord_guild_id: null });
    expect((await admin.from('discord_integrations').update({ discord_channel_id: discordChannel }).eq('channel_id', channelId)).error).toBeNull();
  });
});

describe('remove_discord_webhook', () => {
  it('is refused to crew who do not manage the channel, to outsiders and to the signed out', async () => {
    for (const client of [cast.jordan.client, cast.riley.client, anonClient()]) {
      expect((await client.rpc('remove_discord_webhook', { cid: channelId })).error).not.toBeNull();
    }
    expect((await ids()).discord_channel_id).toBe(discordChannel);
  });
});

describe('discord_links', () => {
  it('shows a person only their own link', async () => {
    expect((await cast.sam.client.from('discord_links').select('user_id, discord_user_id')).data).toEqual([{ user_id: cast.sam.id, discord_user_id: discord.sam }]);
    expect((await cast.riley.client.from('discord_links').select('user_id').eq('user_id', cast.sam.id)).data).toEqual([]);
    expect((await anonClient().from('discord_links').select('user_id')).data ?? []).toEqual([]);
  });

  it('cannot be written through the API, only removed by its owner', async () => {
    expect((await cast.riley.client.from('discord_links').insert({ user_id: cast.riley.id, discord_user_id: discord.stranger })).error).not.toBeNull();
    expect((await cast.riley.client.from('discord_links').update({ discord_user_id: discord.sam }).eq('user_id', cast.riley.id)).error).not.toBeNull();
    await cast.riley.client.from('discord_links').delete().eq('user_id', cast.sam.id);
    expect((await admin.from('discord_links').select('user_id').eq('user_id', cast.sam.id)).data).toHaveLength(1);
  });

  it('moves a Discord account to whoever proves it last', async () => {
    expect((await admin.rpc('discord_link_account', { p_user: cast.riley.id, p_discord_user: discord.stranger })).error).toBeNull();
    expect((await admin.from('discord_links').select('discord_user_id').eq('user_id', cast.riley.id).single()).data!.discord_user_id).toBe(discord.stranger);
    expect((await admin.rpc('discord_link_account', { p_user: cast.riley.id, p_discord_user: discord.riley })).error).toBeNull();
  });
});

describe('the Discord functions', () => {
  it('cannot be called by anyone but the server', async () => {
    for (const client of [anonClient(), cast.sam.client]) {
      expect((await client.rpc('discord_link_account', { p_user: cast.sam.id, p_discord_user: discord.stranger })).error).not.toBeNull();
      expect((await client.rpc('discord_post', { p_discord_user: discord.sam, p_discord_channel: discordChannel, p_content: 'x' })).error).not.toBeNull();
      expect((await client.rpc('discord_resolve', { p_discord_user: discord.sam, p_discord_channel: discordChannel })).error).not.toBeNull();
    }
  });
});

describe('discord_post', () => {
  it('posts as the owner and as crew, into the linked channel', async () => {
    const sam = await post(discord.sam, 'Owner from Discord');
    expect(sam.ok).toBe(true);
    const jordan = await post(discord.jordan, 'Crew from Discord');
    expect(jordan.ok).toBe(true);
    const { data } = await cast.sam.client.from('messages').select('sender_id, content, channel_uuid').in('id', [sam.message_id!, jordan.message_id!]);
    expect(data).toEqual(expect.arrayContaining([
      { sender_id: cast.sam.id, content: 'Owner from Discord', channel_uuid: channelId },
      { sender_id: cast.jordan.id, content: 'Crew from Discord', channel_uuid: channelId },
    ]));
  });

  it('refuses an outsider, an unlinked account, an unknown channel and an empty message', async () => {
    expect(await post(discord.riley)).toMatchObject({ ok: false, reason: 'forbidden' });
    expect(await post(discord.stranger)).toMatchObject({ ok: false, reason: 'not-linked' });
    expect(await post(discord.sam, 'x', '20000000009')).toMatchObject({ ok: false, reason: 'no-channel' });
    expect(await post(discord.sam, '   ')).toMatchObject({ ok: false, reason: 'empty' });
    expect((await admin.from('messages').select('id').eq('channel_uuid', channelId).eq('sender_id', cast.riley.id)).data).toEqual([]);
  });

  it('refuses a suspended account', async () => {
    expect((await admin.from('profiles').update({ suspended_at: new Date().toISOString() }).eq('id', cast.jordan.id)).error).toBeNull();
    expect(await post(discord.jordan)).toMatchObject({ ok: false, reason: 'suspended' });
    expect((await admin.from('profiles').update({ suspended_at: null }).eq('id', cast.jordan.id)).error).toBeNull();
  });

  it('answers who and where without posting (for /meet)', async () => {
    const { data } = await admin.rpc('discord_resolve', { p_discord_user: discord.jordan, p_discord_channel: discordChannel });
    expect(data).toMatchObject({ ok: true, user_id: cast.jordan.id, channel_id: channelId });
  });
});

describe('single-use link codes', () => {
  const fresh1 = `30${stamp}1`;
  const fresh2 = `30${stamp}2`;
  const codeA = 'CodeA_0123456789';
  const codeB = 'CodeB_0123456789';
  const codeC = 'CodeC_0123456789';

  it('spends a code id once: a second use is refused and changes nothing', async () => {
    expect((await admin.rpc('discord_link_account_once', { p_user: cast.riley.id, p_discord_user: fresh1, p_code_id: codeA })).error).toBeNull();
    expect((await admin.from('discord_links').select('user_id').eq('discord_user_id', fresh1).single()).data!.user_id).toBe(cast.riley.id);
    const again = await admin.rpc('discord_link_account_once', { p_user: cast.sam.id, p_discord_user: fresh1, p_code_id: codeA });
    expect(again.error?.message ?? '').toContain('already been used');
    expect((await admin.from('discord_links').select('user_id').eq('discord_user_id', fresh1).single()).data!.user_id).toBe(cast.riley.id);
    expect((await admin.from('discord_link_codes').select('user_id').eq('code_id', codeA).single()).data!.user_id).toBe(cast.riley.id);
  });

  it('tells the Cavern account a Discord account leaves when a new link moves it', async () => {
    expect((await admin.rpc('discord_link_account_once', { p_user: cast.sam.id, p_discord_user: fresh1, p_code_id: codeB })).error).toBeNull();
    expect((await admin.from('discord_links').select('user_id').eq('discord_user_id', fresh1).single()).data!.user_id).toBe(cast.sam.id);
    const notes = await admin.from('notifications').select('type, title, link').eq('user_id', cast.riley.id).eq('type', 'discord');
    expect(notes.data).toEqual([expect.objectContaining({ type: 'discord', link: '/settings/discord' })]);
    expect(notes.data![0].title).toContain('Discord account');
  });

  it('is refused to anyone but the server, and a failed call does not burn the code', async () => {
    for (const client of [anonClient(), cast.sam.client]) {
      expect((await client.rpc('discord_link_account_once', { p_user: cast.sam.id, p_discord_user: fresh2, p_code_id: codeC })).error).not.toBeNull();
    }
    const bad = await admin.rpc('discord_link_account_once', { p_user: cast.sam.id, p_discord_user: 'not-a-discord-id', p_code_id: codeC });
    expect(bad.error).not.toBeNull();
    expect((await admin.rpc('discord_link_account_once', { p_user: cast.sam.id, p_discord_user: fresh2, p_code_id: codeC })).error).toBeNull();
    expect((await admin.from('discord_link_codes').select('user_id').eq('code_id', codeC).single()).data!.user_id).toBe(cast.sam.id);
  });

  it('cannot be read or written through the API', async () => {
    for (const client of [anonClient(), cast.sam.client, cast.riley.client]) {
      expect((await client.from('discord_link_codes').select('code_id')).data ?? []).toEqual([]);
    }
  });
});
