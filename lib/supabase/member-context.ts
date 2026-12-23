import { supabase } from '@/lib/supabase/client';

export type MemberOverview = {
  suspended_at: string | null;
  suspended_reason: string | null;
  projects: Array<{ id: string; title: string; relation: 'owner' | 'crew' }>;
};

/** What an admin sees beside a support thread: the member's profile and their last browser errors (admin-only RLS). */
export async function getMemberContext(userId: string) {
  const [profile, errors, overview] = await Promise.all([
    supabase.from('profiles').select('username, role, created_at').eq('id', userId).maybeSingle(),
    supabase.from('client_errors').select('id, message, path, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(5),
    supabase.rpc('admin_member_overview', { p_user: userId }),
  ]);
  if (profile.error) throw new Error(profile.error.message);
  if (errors.error) throw new Error(errors.error.message);
  if (overview.error) throw new Error(overview.error.message);
  const o = overview.data as unknown as MemberOverview;
  return { profile: profile.data, errors: errors.data ?? [], overview: o };
}
