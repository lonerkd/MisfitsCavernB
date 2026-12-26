import { intakeKey } from './keys';
import { addIntake, listMyIntakeKeys } from '@/lib/supabase/intake';

export type KeptOnce<T> = { repeat: true } | { repeat: false; value: T };

/**
 * Run `add` unless this person already keeps `raw` on the project (BACKLOG 3.87), then note its key. The item goes in
 * first and the key after it, so a failed add never leaves a key behind that would hide the retry; failing to note
 * the key only costs the dedupe next time and must not repeat the add. `worthKeeping` lets a caller say the result
 * did not add anything (a pasted board that still waits for the person to choose pins), so no key is noted. The row is
 * labelled `capture`: it records something that already went into the Library (Capture's note or link, a link pasted
 * onto References), so the Sparks list leaves it out rather than offer it as a spark nobody has used.
 */
export async function keepOnce<T>(
  projectId: string,
  userId: string,
  raw: string,
  add: () => Promise<T>,
  worthKeeping: (value: T) => boolean = () => true,
): Promise<KeptOnce<T>> {
  const entry = await intakeKey(raw);
  if (entry && (await listMyIntakeKeys(projectId, userId)).includes(entry.key)) return { repeat: true };
  const value = await add();
  if (worthKeeping(value)) {
    try { await addIntake(projectId, userId, [raw], 'capture'); } catch { /* the library has it */ }
  }
  return { repeat: false, value };
}
