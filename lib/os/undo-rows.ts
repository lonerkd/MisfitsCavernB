// Undo for a delete that is a row (and the rows that go with it). The foreign keys cascade or null a delete's children, so putting
// back only the row loses them: read the row and its children first, delete, and hand `pushUndo` an inverse that inserts them again,
// parent first, under their own ids. If the rows cannot be read (the person may not see them), the delete still happens and
// nothing is pushed, so Undo never claims more than it can do.
import { supabase } from '@/lib/supabase/client';
import { pushUndo, undoOrigin, UndoRefused } from '@/lib/os/undo';

/**
 * Rows to keep: those of `table` whose `column` equals `value`, or (with `fromTable`) whose `column` is one of the ids of the rows
 * already captured from that table (a grandchild: a category's elements' scene links). Parent first, then what cascades with it.
 * `relink` is for a foreign key the delete set to null rather than deleting: it records which rows pointed at the parent, and Undo
 * points them at it again once the parent is back (`column` is that foreign key; `value` is the parent id).
 */
export interface RowSource { table: string; column: string; value?: string; fromTable?: string; fromColumn?: string; relink?: boolean }
export interface RowsBackup {
  tables: Array<{ table: string; rows: Array<Record<string, unknown>> }>;
  relinks: Array<{ table: string; column: string; value: string; ids: string[] }>;
}

const CHUNK = 200;

/** Reads the rows. Null when any read fails: a partial backup would restore a half of what was deleted. */
export async function captureRows(sources: RowSource[]): Promise<RowsBackup | null> {
  const backup: RowsBackup = { tables: [], relinks: [] };
  for (const s of sources) {
    if (s.relink) {
      const { data, error } = await supabase.from(s.table as 'projects').select('id').eq(s.column as 'id', s.value as string);
      if (error) return null;
      backup.relinks.push({ table: s.table, column: s.column, value: s.value as string, ids: ((data ?? []) as Array<{ id: string }>).map((r) => r.id) });
      continue;
    }
    if (s.fromTable) {
      const col = s.fromColumn ?? 'id';
      const ids = backup.tables.filter((t) => t.table === s.fromTable).flatMap((t) => t.rows.map((r) => String(r[col])));
      if (!ids.length) { backup.tables.push({ table: s.table, rows: [] }); continue; }
      const { data, error } = await supabase.from(s.table as 'projects').select('*').in(s.column as 'id', ids);
      if (error) return null;
      backup.tables.push({ table: s.table, rows: (data ?? []) as Array<Record<string, unknown>> });
      continue;
    }
    const { data, error } = await supabase.from(s.table as 'projects').select('*').eq(s.column as 'id', s.value as string);
    if (error) return null;
    backup.tables.push({ table: s.table, rows: (data ?? []) as Array<Record<string, unknown>> });
  }
  return backup;
}

/** Puts the rows back, in the order they were captured, then re-points what had been set to null. A row that is already there means it came back some other way: refuse, do not duplicate. */
export async function restoreRows(backup: RowsBackup): Promise<void> {
  for (const t of backup.tables) {
    for (let i = 0; i < t.rows.length; i += CHUNK) {
      const { error } = await supabase.from(t.table as 'projects').insert(t.rows.slice(i, i + CHUNK) as never);
      if (error) {
        if (error.code === '23505') throw new UndoRefused('That is already back, or was added again since.');
        throw new Error(error.message || 'Could not bring it back');
      }
    }
  }
  for (const r of backup.relinks) {
    if (!r.ids.length) continue;
    const { error } = await supabase.from(r.table as 'projects').update({ [r.column]: r.value } as never).in('id', r.ids);
    if (error) throw new Error('It is back, but something that pointed at it could not be linked again.');
  }
}

/**
 * A delete the person can take back: captures the rows, runs `remove`, and registers the inverse. `after` refreshes the view once
 * the rows are back. The undo origin is taken before the first await, so a slow write cannot land in the wrong place.
 */
export async function undoableDelete(o: { label: string; sources: RowSource[]; remove: () => Promise<unknown>; after?: () => unknown }): Promise<void> {
  const origin = undoOrigin();
  const backup = await captureRows(o.sources);
  await o.remove();
  if (!backup) return;
  pushUndo(o.label, async () => { await restoreRows(backup); await o.after?.(); }, origin);
}
