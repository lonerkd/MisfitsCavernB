// The server's side of two-way Discord: post into the Lounge as the linked
// person, and learn which Discord channel a channel's webhook posts into.
// Every call here runs with the service-role client; the database functions
// (migration 20261228010000) apply the Lounge's own rules to the person.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { discordWebhookUrlSchema } from '@/lib/validation';

type Admin = SupabaseClient<Database>;

export type DiscordPostReason = 'not-linked' | 'no-channel' | 'ambiguous' | 'suspended' | 'forbidden' | 'empty' | 'failed';
export type DiscordPostResult =
  | { ok: true; userId: string; channelId: string; channelName: string; messageId?: string }
  | { ok: false; reason: DiscordPostReason; channelName?: string };

interface Row { ok?: boolean; reason?: string; user_id?: string; channel_id?: string; channel_name?: string; message_id?: string }

function read(data: unknown, error: unknown): DiscordPostResult {
  const r = (data ?? {}) as Row;
  if (error || typeof r.ok !== 'boolean') return { ok: false, reason: 'failed' };
  if (r.ok && r.user_id && r.channel_id) return { ok: true, userId: r.user_id, channelId: r.channel_id, channelName: r.channel_name ?? 'the channel', messageId: r.message_id };
  const reason = (['not-linked', 'no-channel', 'ambiguous', 'suspended', 'forbidden', 'empty'] as const).find((x) => x === r.reason) ?? 'failed';
  return { ok: false, reason, channelName: r.channel_name };
}

/** Post a message into the Lounge channel linked to this Discord channel, as the linked person. */
export async function postFromDiscord(admin: Admin, discordUserId: string, discordChannelId: string, content: string): Promise<DiscordPostResult> {
  const { data, error } = await admin.rpc('discord_post', { p_discord_user: discordUserId, p_discord_channel: discordChannelId, p_content: content });
  return read(data, error);
}

/** Who this Discord person is here and whether they may post in the linked channel, without posting. */
export async function resolveFromDiscord(admin: Admin, discordUserId: string, discordChannelId: string): Promise<DiscordPostResult> {
  const { data, error } = await admin.rpc('discord_resolve', { p_discord_user: discordUserId, p_discord_channel: discordChannelId });
  return read(data, error);
}

/** What to tell the person in Discord when a post could not go through. */
export function reasonText(reason: DiscordPostReason, channelName?: string): string {
  switch (reason) {
    case 'not-linked': return 'Your Discord account isn’t linked to the Cavern yet. Get a code in the Cavern’s Settings › Discord, then type /link with it here.';
    case 'no-channel': return 'This Discord channel isn’t connected to a Lounge channel. A channel manager connects it in the Lounge: Manage channel › Discord bridge.';
    case 'ambiguous': return 'This Discord channel is connected to more than one Lounge channel, so nothing was posted. Keep one connection in the Lounge.';
    case 'suspended': return 'Your Cavern account is suspended, so it can’t post.';
    case 'forbidden': return `You can’t post in #${channelName ?? 'this channel'} in the Lounge.`;
    case 'empty': return 'There was nothing to post.';
    default: return 'The Cavern couldn’t post that just now. Try again in a moment.';
  }
}

const SNOWFLAKE = /^[0-9]{5,25}$/;

/** The Discord channel and server ids out of Discord's answer about a webhook or a message it posted, or null. */
export function discordIdsFrom(body: unknown): { channelId: string; guildId: string | null } | null {
  const b = (body ?? {}) as { channel_id?: unknown; guild_id?: unknown };
  if (typeof b.channel_id !== 'string' || !SNOWFLAKE.test(b.channel_id)) return null;
  return { channelId: b.channel_id, guildId: typeof b.guild_id === 'string' && SNOWFLAKE.test(b.guild_id) ? b.guild_id : null };
}

export type LearnResult = 'recorded' | 'taken' | 'none';

/**
 * Save which Discord channel a Lounge channel's webhook posts into, as Discord itself said. A Discord channel already
 * connected to another Lounge channel stays with that one ('taken'), so a second webhook never silences the first.
 * With onlyIfUnknown, a channel whose Discord channel is already known is left alone.
 */
export async function recordDiscordChannel(admin: Admin, channelId: string, ids: { channelId: string; guildId: string | null }, onlyIfUnknown = false): Promise<LearnResult> {
  const { data: other, error } = await admin.from('discord_integrations').select('channel_id')
    .eq('discord_channel_id', ids.channelId).neq('channel_id', channelId).limit(1);
  if (error) return 'none';
  if (other && other.length > 0) return 'taken';
  let update = admin.from('discord_integrations')
    .update({ discord_channel_id: ids.channelId, discord_guild_id: ids.guildId })
    .eq('channel_id', channelId);
  if (onlyIfUnknown) update = update.is('discord_channel_id', null);
  const { error: writeError } = await update;
  return writeError ? 'none' : 'recorded';
}

/** Ask Discord where a channel's stored webhook posts, and save it. */
export async function learnDiscordChannel(admin: Admin, channelId: string): Promise<LearnResult> {
  const { data } = await admin.from('discord_integrations').select('webhook_url').eq('channel_id', channelId).maybeSingle();
  const url = discordWebhookUrlSchema.safeParse(data?.webhook_url);
  if (!url.success) return 'none';
  try {
    const res = await fetch(url.data, { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(8_000) });
    if (!res.ok) return 'none';
    const ids = discordIdsFrom(await res.json());
    return ids ? recordDiscordChannel(admin, channelId, ids) : 'none';
  } catch {
    return 'none';
  }
}
