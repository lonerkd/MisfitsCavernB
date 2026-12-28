import { supabase } from './client';
import { awaitOSUser } from '@/lib/os';
import type { ChannelAudience } from '@/lib/lounge/audience';

export interface Channel {
  id: string;
  project_id: string | null;
  name: string;
  type: 'text' | 'voice';
  /** Who can see it (lib/lounge/audience). */
  audience: ChannelAudience;
  topic: string | null;
  position: number;
  is_private: boolean;
  post_policy: 'viewers' | 'members' | 'managers';
  created_by: string | null;
  created_at: string;
}

export interface ChannelMember {
  id: string;
  channel_id: string;
  user_id: string;
  can_post: boolean;
  can_manage: boolean;
  profiles?: { username: string; avatar_url?: string };
}

export async function listChannels(projectId?: string | null): Promise<Channel[]> {
  let q = supabase.from('channels').select('*').order('position').order('created_at');
  const { data } = await q;
  const all = (data as Channel[]) || [];

  // Community, this project's, and other productions' public channels.
  return all.filter(c => c.project_id === null || (projectId && c.project_id === projectId) || c.audience === 'public');
}

/** A project channel, or (project_id null, admins only) a community channel. */
export async function createChannel(input: {
  project_id: string | null;
  name: string;
  type?: 'text' | 'voice';
  audience?: ChannelAudience;
  is_private?: boolean;
  post_policy?: 'viewers' | 'members' | 'managers';
  topic?: string;
}): Promise<{ channel: Channel | null; error: string | null }> {
  const user = await awaitOSUser();
  const name = input.name.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 40);

  const { error } = await supabase.from('channels').insert({
    project_id: input.project_id,
    name,
    type: input.type || 'text',
    audience: input.audience || (input.project_id ? 'team' : 'users'),
    is_private: input.is_private || false,
    post_policy: input.post_policy || 'viewers',
    topic: input.topic || null,
    created_by: user?.id,
  });
  if (error) return { channel: null, error: error.message };

  const scoped = supabase.from('channels').select('*');
  const { data, error: fetchError } = await (input.project_id ? scoped.eq('project_id', input.project_id) : scoped.is('project_id', null))
    .eq('name', name)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (fetchError || !data) return { channel: null, error: fetchError?.message || 'Channel created but could not be re-fetched' };

  if (input.is_private && user) {
    await supabase.from('channel_members').insert({ channel_id: data.id, user_id: user.id, can_post: true, can_manage: true });
  }
  return { channel: data as Channel, error: null };
}

export async function updateChannel(id: string, patch: Partial<Pick<Channel, 'name' | 'topic' | 'is_private' | 'post_policy' | 'position' | 'audience'>>) {
  const { error } = await supabase.from('channels').update(patch).eq('id', id);
  return error?.message || null;
}

export async function deleteChannel(id: string) {
  const { error } = await supabase.from('channels').delete().eq('id', id);
  return error?.message || null;
}

export async function listChannelMembers(channelId: string): Promise<ChannelMember[]> {
  const { data } = await supabase
    .from('channel_members')
    .select('*, profiles(username, avatar_url)')
    .eq('channel_id', channelId);
  return (data as ChannelMember[]) || [];
}

export async function addChannelMember(channelId: string, userId: string, opts?: { can_post?: boolean; can_manage?: boolean }) {
  const { error } = await supabase.from('channel_members').insert({
    channel_id: channelId, user_id: userId,
    can_post: opts?.can_post ?? true, can_manage: opts?.can_manage ?? false,
  });
  return error?.message || null;
}

export async function removeChannelMember(id: string) {
  const { error } = await supabase.from('channel_members').delete().eq('id', id);
  return error?.message || null;
}

export async function canPostChannel(channelId: string): Promise<boolean> {
  const { data } = await supabase.rpc('can_post_channel', { cid: channelId });
  return !!data;
}
export async function canManageChannel(channelId: string): Promise<boolean> {
  const { data } = await supabase.rpc('can_manage_channel', { cid: channelId });
  return !!data;
}

export async function hasDiscordWebhook(channelId: string): Promise<boolean> {
  const { data } = await supabase.rpc('has_discord_webhook', { cid: channelId });
  return !!data;
}
export async function setDiscordWebhook(channelId: string, webhookUrl: string): Promise<string | null> {
  const user = await awaitOSUser();

  // The old webhook goes first (a client cannot see the row, so a plain delete would remove nothing).
  const removed = await supabase.rpc('remove_discord_webhook', { cid: channelId });
  if (removed.error) return removed.error.message;
  const { error } = await supabase.from('discord_integrations').insert({
    channel_id: channelId, webhook_url: webhookUrl, created_by: user?.id,
  });
  return error?.message || null;
}

/**
 * Has the server ask Discord which Discord channel the new webhook posts into, so Discord can post back here.
 * 'taken' when that Discord channel is already connected to another Lounge channel (it stays there); 'none' when
 * nothing was learned (the next message sent out tries again).
 */
export async function learnDiscordChannel(channelId: string): Promise<'recorded' | 'taken' | 'none'> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return 'none';
    const res = await fetch('/api/discord/channel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ channelId }),
    });
    const body = await res.json().catch(() => ({})) as { result?: string };
    return body.result === 'recorded' || body.result === 'taken' ? body.result : 'none';
  } catch {
    return 'none';
  }
}

/** The Discord account linked to the signed-in person, or null. Throws when the read fails, so a failure is never shown as "not linked". */
export async function myDiscordLink(): Promise<{ discord_user_id: string; linked_at: string } | null> {
  const { data, error } = await supabase.from('discord_links').select('discord_user_id, linked_at').maybeSingle();
  if (error) throw error;
  return data ?? null;
}

/** Removes the signed-in person's Discord link; the error's message, or null. */
export async function unlinkDiscord(): Promise<string | null> {
  const user = await awaitOSUser();
  if (!user) return 'Sign in first.';
  const { error } = await supabase.from('discord_links').delete().eq('user_id', user.id);
  return error?.message || null;
}
export async function removeDiscordWebhook(channelId: string): Promise<string | null> {
  const { error } = await supabase.rpc('remove_discord_webhook', { cid: channelId });
  return error?.message || null;
}

/** Lets a channel member post or manage (or not); the error's message, or null. */
export async function setChannelMemberRights(id: string, rights: { can_post?: boolean; can_manage?: boolean }): Promise<string | null> {
  const { error } = await supabase.from('channel_members').update(rights).eq('id', id);
  return error?.message || null;
}
