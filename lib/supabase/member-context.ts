import { supabase } from '@/lib/supabase/client';

/** What an admin sees beside a support thread: the member's profile and their last browser errors (admin-only RLS). */
export async function getMemberContext(userId: string) {
  const [profile, errors] = await Promise.all([
    supabase.from('profiles').select('username, role, created_at').eq('id', userId).maybeSingle(),
    supabase.from('client_errors').select('id, message, path, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(5),
  ]);
  if (profile.error) throw new Error(profile.error.message);
  if (errors.error) throw new Error(errors.error.message);
  return { profile: profile.data, errors: errors.data ?? [] };
}
