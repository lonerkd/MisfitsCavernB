// Server-side reads for the Discord bridge (/api/discord/notify). Each takes
// the client it must run as: the right to post is asked as the signed-in
// user (the database decides), the webhook and sender name are read with the service
// role because discord_integrations is not readable by members.

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

type Db = SupabaseClient<Database>;

/** May this user post in the channel? Run with a client carrying the user's token: the same rule that guards a message insert. */
export async function canPostChannel(asUser: Db, channelId: string): Promise<boolean> {
  const { data, error } = await asUser.rpc('can_post_channel', { cid: channelId });
  return !error && data === true;
}

/** Suspended accounts are refused their inserts by a trigger, not by can_post_channel. A failed read counts as suspended. Service-role client. */
export async function isSuspended(admin: Db, userId: string): Promise<boolean> {
  const { data, error } = await admin.from('profiles').select('suspended_at').eq('id', userId).maybeSingle();
  return !!error || !data || data.suspended_at !== null;
}

/** The channel's Discord webhook URL, or null (none set, or the read failed). Service-role client. */
export async function getChannelWebhookUrl(admin: Db, channelId: string): Promise<string | null> {
  const { data, error } = await admin.from('discord_integrations').select('webhook_url').eq('channel_id', channelId).maybeSingle();
  return error ? null : data?.webhook_url ?? null;
}

/** A person's username, or null. Service-role client. */
export async function getUsername(admin: Db, userId: string): Promise<string | null> {
  const { data } = await admin.from('profiles').select('username').eq('id', userId).maybeSingle();
  return data?.username ?? null;
}
