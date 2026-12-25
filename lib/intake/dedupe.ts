// Dedupe one batch of intake against itself and against what is already kept. Pure.

import { intakeKey, type IntakeKey } from './keys';

export interface IntakeBatch {
  /** Seen for the first time, with that first occurrence's raw text. */
  items: IntakeKey[];
  /** Already known, or earlier in this batch. Each keeps its own raw text. */
  repeats: IntakeKey[];
}

/**
 * `known` holds keys already stored for this user and project. Empty input is
 * in neither list. Both lists keep the order of `raws`.
 */
export async function dedupeIntake(raws: readonly string[], known: Iterable<string> = []): Promise<IntakeBatch> {
  const seen = new Set(known);
  const batch: IntakeBatch = { items: [], repeats: [] };
  // Hashing may finish in any order; Promise.all keeps the given one.
  for (const entry of await Promise.all(raws.map(intakeKey))) {
    if (!entry) continue;
    if (seen.has(entry.key)) batch.repeats.push(entry);
    else {
      seen.add(entry.key);
      batch.items.push(entry);
    }
  }
  return batch;
}
