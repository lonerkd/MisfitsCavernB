import { supabase } from '@/lib/supabase/client';
import { SFX_BUCKET } from '@/lib/supabase/audio';

// Leaving the suite (supabase/migrations/20260929090000_account_deletion.sql).
// The database decides what goes and what stays; files can only be removed
// through the Storage API, so the app clears the files of the projects that go
// before the account itself is deleted.

export interface CrewChoice { id: string; username: string; role: string }
export interface SharedProject { id: string; title: string; crew: CrewChoice[] }
export interface DeletionPlan {
  username: string;
  /** Projects other people work on — hand over (or delete) these first. */
  shared: SharedProject[];
  /** Projects that go with the account. */
  solo: { id: string; title: string }[];
  /** Stored files of the solo projects, by bucket. */
  files: Record<string, string[]>;
}

export async function getDeletionPlan(): Promise<DeletionPlan> {
  const { data, error } = await supabase.rpc('account_deletion_plan');
  if (error) throw new Error(error.message);
  return data as unknown as DeletionPlan;
}

export async function transferProject(projectId: string, toUserId: string): Promise<void> {
  const { error } = await supabase.rpc('transfer_project', { p_project: projectId, p_to: toUserId });
  if (error) throw new Error(error.message);
}

/** Paths in batches, so a big library doesn't become one huge request. */
export function batches<T>(items: T[], size = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Remove in batches, then confirm. `remove` succeeds without error when a policy
 * hides a file from the caller, so every path the API didn't report as removed is
 * checked — if one still exists, stop before the account (and the record of those
 * files) is deleted.
 */
export async function removeFiles(bucket: string, paths: string[]) {
  const store = supabase.storage.from(bucket);
  for (const batch of batches(paths)) {
    const { data, error } = await store.remove(batch);
    if (error) throw new Error(`Couldn't remove your files (${bucket}): ${error.message}`);
    const removed = new Set((data ?? []).map((f) => f.name));
    for (const path of batch.filter((p) => !removed.has(p))) {
      const { data: stillThere, error: checkError } = await store.exists(path);
      if (checkError) throw new Error(`Couldn't confirm your files were removed (${bucket}): ${checkError.message}`);
      if (stillThere) throw new Error(`Couldn't remove all your files (${bucket}); your account was not deleted.`);
    }
  }
}

/**
 * Delete the signed-in account for good. `confirm` is the username, typed.
 * Removes the solo projects' files and the account's own sound effects first,
 * then the account (which refuses while shared projects remain), then signs out.
 */
export async function deleteMyAccount(userId: string, confirm: string): Promise<void> {
  const plan = await getDeletionPlan();
  if (plan.shared.length) throw new Error('Hand over or delete the projects other people work on first.');
  if (confirm.trim() !== plan.username) throw new Error('Type your username to confirm.');

  for (const [bucket, paths] of Object.entries(plan.files)) await removeFiles(bucket, paths.filter(Boolean));
  const { data: sfx } = await supabase.storage.from(SFX_BUCKET).list(userId, { limit: 1000 });
  if (sfx?.length) await removeFiles(SFX_BUCKET, sfx.map((f) => `${userId}/${f.name}`));

  const { error } = await supabase.rpc('delete_my_account', { p_confirm: confirm.trim() });
  if (error) throw new Error(error.message);
  // The session belongs to an account that no longer exists.
  // Dynamic import: push code stays out of every page's first-load JS (bundle budget).
  const { forgetThisDevicePush } = await import('@/lib/push/client');
  await forgetThisDevicePush();
  const { forgetCopies } = await import('@/lib/studio/live-cache');
  forgetCopies(userId);
  await supabase.auth.signOut({ scope: 'local' });
}
