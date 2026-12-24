// Admin writes to the Path's rules (public.path_rules). RLS: everyone signed in reads, only an admin writes. A row is only
// what differs from the shipped rule; deleting it puts the shipped rule back (lib/os/rules).

import { supabase } from './client';
import type { Json } from './database.types';
import { forgetPathRules } from '@/lib/os/facts';

export interface RuleEdit { key: string; patch: Record<string, unknown>; off: boolean; updated_at: string }

export async function loadRuleEdits(): Promise<RuleEdit[]> {
  const { data, error } = await supabase.from('path_rules').select('key, patch, off, updated_at');
  if (error) throw new Error('Could not load the rules');
  return (data ?? []).map((r) => ({ key: r.key, patch: (r.patch ?? {}) as Record<string, unknown>, off: r.off, updated_at: r.updated_at }));
}

/** Save an edit (or the off switch) for one rule. Returns an error message, or null. */
export async function saveRuleEdit(key: string, patch: Record<string, unknown>, off: boolean): Promise<string | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return 'Sign in again to save.';
  const { error } = await supabase.from('path_rules').upsert({ key, patch: patch as unknown as NonNullable<Json>, off, updated_by: auth.user.id }, { onConflict: 'key' });
  if (!error) forgetPathRules();
  return error ? error.message : null;
}

/** Put the shipped rule back. Returns an error message, or null. */
export async function resetRuleEdit(key: string): Promise<string | null> {
  const { error } = await supabase.from('path_rules').delete().eq('key', key);
  if (!error) forgetPathRules();
  return error ? error.message : null;
}
