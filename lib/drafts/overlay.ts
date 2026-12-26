// Draft mode (BACKLOG 3.88, slice 17, P17b): a panel in draft mode shows the live rows with the person's staged changes laid over
// them, without writing anything. Pure: `applyOverlay` takes the live rows and the draft's changes for one table.

export interface StagedChange {
  table: string;
  row_id: string;
  op: 'insert' | 'update' | 'delete';
  patch: Record<string, unknown>;
  /** When the change was last staged (a restage folds into the same change and moves this). */
  updated_at: string;
}

export type Overlaid<T> = T & { draft?: 'new' | 'changed' | 'removed'; changedSince?: boolean };

/** Someone changed the live row after the change was staged, so the draft no longer starts from what it shows. */
export function changedSince(row: { updated_at?: string | null }, change: Pick<StagedChange, 'updated_at'>): boolean {
  return !!row.updated_at && Date.parse(row.updated_at) > Date.parse(change.updated_at);
}

/**
 * The live rows with the draft laid over them: an update's patch applied (marked changed), a delete marked removed (kept, so it can
 * be struck through), an insert added at the end (marked new). Several changes to one row apply oldest first, so the latest wins.
 * Changes to other tables are ignored. Nothing in `rows` is mutated.
 */
export function applyOverlay<T extends { id: string; updated_at?: string | null }>(rows: readonly T[], changes: readonly StagedChange[], table: string): Overlaid<T>[] {
  const mine = changes.filter((c) => c.table === table).sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
  const byRow = new Map<string, StagedChange[]>();
  for (const c of mine) byRow.set(c.row_id, [...(byRow.get(c.row_id) ?? []), c]);
  const live = new Set(rows.map((r) => r.id));

  const out: Overlaid<T>[] = rows.map((r) => {
    const cs = byRow.get(r.id);
    if (!cs) return { ...r };
    let row: Overlaid<T> = { ...r };
    for (const c of cs) {
      if (c.op === 'delete') row = { ...row, draft: 'removed' };
      else if (c.op === 'update') row = { ...row, ...c.patch, id: r.id, draft: row.draft === 'removed' ? 'removed' : 'changed' } as Overlaid<T>;
    }
    return { ...row, changedSince: changedSince(r, cs[cs.length - 1]) };
  });
  for (const [rowId, cs] of byRow) {
    if (live.has(rowId)) continue;
    const ins = cs.find((c) => c.op === 'insert');
    if (!ins || cs.some((c) => c.op === 'delete')) continue;
    const patched = cs.filter((c) => c.op !== 'delete').reduce<Record<string, unknown>>((acc, c) => ({ ...acc, ...c.patch }), {});
    out.push({ ...(patched as T), id: rowId, draft: 'new' });
  }
  return out;
}

/** How many changes the draft holds for the bar ("Your draft: 4 changes"): one per row, folded. */
export function draftCount(changes: readonly StagedChange[]): number {
  return new Set(changes.map((c) => `${c.table}:${c.row_id}`)).size;
}
