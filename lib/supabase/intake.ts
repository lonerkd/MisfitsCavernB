import { supabase } from './client';
import { dedupeIntake } from '@/lib/intake/dedupe';
import type { IntakeKey } from '@/lib/intake/keys';

// Intake, stored (BACKLOG 3.87): a pasted link or a jotted note, kept once per
// person per project. The database's unique (user, project, key) is the final
// word; these wrappers speak for the signed-in person (RLS lets a person touch
// only their own rows) and check the keys first so a batch reports what was new.

export interface IntakeResult {
  /** Stored by this call, in the order given. */
  added: IntakeKey[];
  /** Already kept, or earlier in this batch. */
  repeats: IntakeKey[];
  /** Longer than the table allows; not stored, and they do not stop the rest. */
  tooLong: IntakeKey[];
}

/** The table's `char_length(raw)` ceiling; it counts code points, not UTF-16 units. */
export const INTAKE_MAX_CHARS = 20000;

/** The keys I already keep on this project. */
export async function listMyIntakeKeys(projectId: string, userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('intake_items')
    .select('key')
    .eq('project_id', projectId)
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []).map((r) => r.key);
}

/** Where a row came from, as the browser's writers name it (the API names its own). */
export type IntakeSource = 'paste' | 'capture' | 'share' | 'import';

const row = (projectId: string, userId: string, e: IntakeKey, source?: IntakeSource) => ({
  project_id: projectId,
  user_id: userId,
  key: e.key,
  raw: e.raw,
  flags: e.flags,
  ...(source ? { source } : {}),
});

/**
 * Keep a batch once. Empty entries are skipped. If another tab stored one of
 * them meanwhile (`23505`), that entry is a repeat, not a failure.
 */
export async function addIntake(
  projectId: string, userId: string, raws: readonly string[], source?: IntakeSource,
): Promise<IntakeResult> {
  const batch = await dedupeIntake(raws, await listMyIntakeKeys(projectId, userId));
  const tooLong = batch.items.filter((e) => [...e.raw].length > INTAKE_MAX_CHARS);
  const items = batch.items.filter((e) => !tooLong.includes(e));
  const result: IntakeResult = { added: [], repeats: [...batch.repeats], tooLong };
  if (!items.length) return result;

  const all = await supabase.from('intake_items').insert(items.map((e) => row(projectId, userId, e, source)));
  if (!all.error) {
    result.added = items;
    return result;
  }
  if (all.error.code !== '23505') throw all.error;

  // A race: the whole batch was refused. Keep what is new, one by one.
  for (const e of items) {
    const one = await supabase.from('intake_items').insert(row(projectId, userId, e, source));
    if (!one.error) result.added.push(e);
    else if (one.error.code === '23505') result.repeats.push(e);
    else throw one.error;
  }
  return result;
}

/** Take one item back. */
export async function removeIntake(projectId: string, userId: string, key: string): Promise<void> {
  const { error } = await supabase
    .from('intake_items')
    .delete()
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .eq('key', key);
  if (error) throw error;
}
