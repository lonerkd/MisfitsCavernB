// Badges on a profile (profile_badges): signed-in people read them, only admins grant or remove them (database rules).
import { supabase } from '@/lib/supabase/client';

export const BADGES = ['owner', 'admin', 'vip', 'contributor', 'supporter'] as const;
export type Badge = (typeof BADGES)[number];
export const BADGE_LABEL: Record<Badge, string> = { owner: 'Owner', admin: 'Admin', vip: 'VIP', contributor: 'Repo contributor', supporter: 'Supporter' };

/** Every badge held, by person. */
export async function listBadges(): Promise<Map<string, Badge[]>> {
  const { data, error } = await supabase.from('profile_badges').select('user_id, badge');
  if (error) throw new Error(error.message);
  const out = new Map<string, Badge[]>();
  for (const r of data ?? []) {
    if (!(BADGES as readonly string[]).includes(r.badge)) continue;
    out.set(r.user_id, [...(out.get(r.user_id) ?? []), r.badge as Badge]);
  }
  for (const [id, list] of out) out.set(id, [...list].sort((a, b) => BADGES.indexOf(a) - BADGES.indexOf(b)));
  return out;
}

/** Grants or removes one badge. Returns an error message, or null. */
export async function setBadge(userId: string, badge: Badge, on: boolean): Promise<string | null> {
  const { error } = on
    ? await supabase.from('profile_badges').upsert({ user_id: userId, badge }, { onConflict: 'user_id,badge', ignoreDuplicates: true })
    : await supabase.from('profile_badges').delete().eq('user_id', userId).eq('badge', badge);
  return error ? error.message : null;
}
