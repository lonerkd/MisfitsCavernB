// What the Sparks list shows, and a kept row's state as read (BACKLOG 3.88, slices 4 and 5). The same rules as the list's query, for
// the panel's own updates and as the tested statement of them. Pure.

export interface IntakeRowLike { source: string; created_at: string; state: string; promoted_item: string | null }

/**
 * A row belongs in Sparks unless it is Capture's bookkeeping: rows with source `capture`, and `paste` rows made before the gate
 * (`legacyBefore`, when the source default became `capture`), which are older Capture rows labelled `paste`.
 */
export function isSpark(row: Pick<IntakeRowLike, 'source' | 'created_at'>, legacyBefore: string | null): boolean {
  if (row.source === 'capture') return false;
  if (row.source === 'paste' && legacyBefore && Date.parse(row.created_at) < Date.parse(legacyBefore)) return false;
  return true;
}

export type EffectiveState = 'kept' | 'promoted' | 'dismissed' | string;

/**
 * The state as read: a row marked promoted whose thing was deleted (the foreign key set `promoted_item` to null) reads as kept again,
 * with `was_promoted` so the panel can say so. Stored rows are never rewritten for this.
 */
export function effectiveState(row: Pick<IntakeRowLike, 'state' | 'promoted_item'>): { state: EffectiveState; was_promoted: boolean } {
  if (row.state === 'promoted' && !row.promoted_item) return { state: 'kept', was_promoted: true };
  return { state: row.state, was_promoted: false };
}
