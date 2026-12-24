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
 * points them at it again once the parent is back (`column` is that foreign key; `value` is the parent id). `defer` names columns an
 * insert policy will not accept as they were (a post note may not be inserted already resolved): they go in empty and are set
 * afterwards, row by row. `and` narrows a source by more columns (a crew member's crafts: their user id on this project only).
 */
export interface RowSource { table: string; column: string; value?: string; fromTable?: string; fromColumn?: string; relink?: boolean; orderBy?: string; defer?: string[]; and?: Record<string, string> }
export interface RowsBackup {
  tables: Array<{ table: string; rows: Array<Record<string, unknown>>; defer?: string[] }>;
  relinks: Array<{ table: string; column: string; value: string; ids: string[] }>;
}

const CHUNK = 200;
const PAGE = 1000; // the Data API's row limit: read in pages, or a big cascade would be backed up only in part

type Filterable = { eq: (c: string, v: string) => Filterable; in: (c: string, v: string[]) => Filterable; order: (c: string) => { range: (a: number, b: number) => PromiseLike<{ data: unknown; error: unknown }> } };
async function readAll(table: string, apply: (q: Filterable) => Filterable, orderBy = 'id'): Promise<Array<Record<string, unknown>> | null> {
  const out: Array<Record<string, unknown>> = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await apply(supabase.from(table as 'projects').select('*') as unknown as Filterable).order(orderBy).range(from, from + PAGE - 1);
    if (error) return null;
    const rows = (data ?? []) as Array<Record<string, unknown>>;
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

/** Reads the rows. Null when any read fails, or when the first (primary) source holds nothing: a partial or empty backup would claim an Undo that cannot bring anything back. */
export async function captureRows(sources: RowSource[]): Promise<RowsBackup | null> {
  const backup: RowsBackup = { tables: [], relinks: [] };
  for (const [i, s] of sources.entries()) {
    if (s.relink) {
      const rows = await readAll(s.table, (q) => q.eq(s.column, s.value as string), s.orderBy);
      if (!rows) return null;
      backup.relinks.push({ table: s.table, column: s.column, value: s.value as string, ids: rows.map((r) => String(r.id)) });
      continue;
    }
    let rows: Array<Record<string, unknown>> | null;
    const narrow = (q: Filterable) => Object.entries(s.and ?? {}).reduce((acc, [c, v]) => acc.eq(c, v), q);
    if (s.fromTable) {
      const col = s.fromColumn ?? 'id';
      const ids = backup.tables.filter((t) => t.table === s.fromTable).flatMap((t) => t.rows.map((r) => String(r[col])));
      rows = [];
      for (let j = 0; j < ids.length && rows; j += CHUNK) {
        const part = await readAll(s.table, (q) => narrow(q.in(s.column, ids.slice(j, j + CHUNK))), s.orderBy);
        rows = part ? [...rows, ...part] : null;
      }
    } else {
      rows = await readAll(s.table, (q) => narrow(q.eq(s.column, s.value as string)), s.orderBy);
    }
    if (!rows || (i === 0 && rows.length === 0)) return null;
    backup.tables.push({ table: s.table, rows, ...(s.defer ? { defer: s.defer } : {}) });
  }
  return backup;
}

/**
 * Puts the rows back, in the order they were captured, then re-points what had been set to null. A row that is already there means
 * it came back some other way: refuse, do not duplicate. If any step fails, what this call inserted is taken out again (the first
 * table's rows, whose children cascade), so a failed Undo leaves things as they were instead of half back.
 */
export async function restoreRows(backup: RowsBackup): Promise<void> {
  // The insert policies of the Studio's tables want `created_by` to be the person inserting, so a row someone else made (or whose
  // maker's account is gone) is put back under the person who is undoing it, rather than refusing the whole restore.
  const me = (await supabase.auth.getSession()).data.session?.user.id;
  const own = (r: Record<string, unknown>) => (me && 'created_by' in r && r.created_by !== me ? { ...r, created_by: me } : r);
  const head = backup.tables[0];
  const inHead: string[] = [];
  const rollBack = async () => {
    if (head && inHead.length) await supabase.from(head.table as 'projects').delete().in('id', inHead);
  };
  try {
    for (const [ti, t] of backup.tables.entries()) {
      const blank = (r: Record<string, unknown>) => (t.defer ? { ...r, ...Object.fromEntries(t.defer.map((c) => [c, null])) } : r);
      for (let i = 0; i < t.rows.length; i += CHUNK) {
        const part = t.rows.slice(i, i + CHUNK).map(own).map(blank);
        const { error } = await supabase.from(t.table as 'projects').insert(part as never);
        if (error) {
          if (error.code === '23505') throw new UndoRefused('That is already back, or was added again since.');
          if (error.code === '42501') throw new UndoRefused('You cannot put that back: it was made by someone else or is no longer allowed.');
          throw new Error(error.message || 'Could not bring it back');
        }
        if (ti === 0) inHead.push(...part.map((r) => String(r.id)));
      }
    }
    // What the policies would not take on insert is set now, one row at a time (a resolved note is resolved in the restorer's name).
    for (const t of backup.tables) {
      if (!t.defer) continue;
      for (const r of t.rows.map(own)) {
        const patch = Object.fromEntries(t.defer.filter((c) => r[c] !== null && r[c] !== undefined).map((c) => [c, c.endsWith('_by') && me ? me : r[c]]));
        if (!Object.keys(patch).length) continue;
        const { error } = await supabase.from(t.table as 'projects').update(patch as never).eq('id', String(r.id));
        if (error) throw new UndoRefused('Something about it could not be put back as it was, so nothing was put back.');
      }
    }
    for (const r of backup.relinks) {
      if (!r.ids.length) continue;
      // Only rows still empty are pointed back: one somebody pointed elsewhere while Undo waited is theirs and is left alone.
      const { data, error } = await supabase.from(r.table as 'projects').update({ [r.column]: r.value } as never).in('id', r.ids).is(r.column as 'id', null).select('id');
      if (error) throw new UndoRefused('Something that pointed at it could not be linked again, so nothing was put back.');
      const done = new Set((data ?? []).map((d) => String((d as { id: string }).id)));
      const missed = r.ids.filter((id) => !done.has(id));
      if (missed.length) {
        const { data: still, error: e2 } = await supabase.from(r.table as 'projects').select('id').in('id', missed).is(r.column as 'id', null);
        // Still empty and not updated: a policy refused it. Pointed elsewhere (or gone): not ours to overwrite.
        if (e2 || (still ?? []).length) throw new UndoRefused('Something that pointed at it could not be linked again, so nothing was put back.');
      }
    }
  } catch (e) {
    await rollBack();
    throw e;
  }
}

/** A stored file the delete would take with it. It is kept while Undo is on offer and removed when Undo is let go of. */
export interface HeldFile { bucket: string; path: string; table: string; id: string }

const PENDING_KEY = 'mc_pending_file_purge';
const HOLD_MS = 10 * 60 * 1000;
const alive = new Set<string>(); // held by an Undo that this page can still run
type Pending = HeldFile & { at: number; seen?: number };
const beats = new Map<string, ReturnType<typeof setInterval>>();
const BEAT_MS = 60_000;

function readPending(): Pending[] {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]') as Pending[]; } catch { return []; }
}
function writePending(list: Pending[]): void {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(list)); } catch { /* a device cache: without it a leftover file waits for the next sweep that can see it */ }
}
const keyOf = (f: HeldFile) => `${f.bucket}/${f.path}`;
const removeFile = (f: HeldFile) => supabase.storage.from(f.bucket).remove([f.path]);

/** Removes the held file unless its row is back (then the file is in use). True when nothing is left to do for it. */
async function purgeIfGone(f: HeldFile): Promise<boolean> {
  const { data, error } = await supabase.from(f.table as 'projects').select('id').eq('id', f.id).limit(1);
  if (error) return false;
  if ((data ?? []).length) return true;
  const { error: e } = await removeFile(f);
  return !e;
}

/**
 * Removes the files a closed tab left behind: a held file whose row is still gone and whose Undo this page does not hold. Run it
 * once when the Studio opens. A file whose row is back (Undo ran in another tab) is left alone.
 */
export async function sweepHeldFiles(): Promise<void> {
  const now = Date.now();
  const keep: Pending[] = [];
  for (const f of readPending()) {
    // A hold another tab is keeping alive stamps `seen` every minute; one nobody has stamped for ten minutes is a closed tab's.
    if (alive.has(keyOf(f)) || now - (f.seen ?? f.at) < HOLD_MS) { keep.push(f); continue; }
    if (!(await purgeIfGone(f))) keep.push(f);
  }
  writePending(keep);
}

/**
 * A delete the person can take back. Reads what the delete will take with it, runs it, and only if it really ran offers Undo.
 * `remove` may resolve to 'queued' (a write held for when the connection returns): no Undo is offered then, the delete has not
 * happened yet and an inverse now would be refused as a duplicate. With `file`, `remove` must leave the stored file alone: it is
 * kept while Undo is on offer and removed when Undo is let go of (or at once when no Undo could be offered).
 * With `redoAfter` (how the screen removes the rows again), Shift+Z re-runs `remove` on the restored rows.
 */
export async function undoableDelete(o: { label: string; sources: RowSource[]; remove: () => Promise<unknown>; after?: () => unknown; redoAfter?: () => unknown; file?: HeldFile }): Promise<boolean> {
  const origin = undoOrigin();
  const backup = await captureRows(o.sources);
  const result = await o.remove();
  const f = o.file;
  if (!backup || result === 'queued') {
    if (f && result !== 'queued') await removeFile(f);
    return false;
  }
  const k = f ? keyOf(f) : '';
  const stop = () => { const t = beats.get(k); if (t) clearInterval(t); beats.delete(k); alive.delete(k); };
  const hold = () => {
    if (!f) return;
    alive.add(k);
    const stamp = () => writePending(readPending().map((p) => (keyOf(p) === k ? { ...p, seen: Date.now() } : p)));
    writePending([...readPending().filter((p) => keyOf(p) !== k), { ...f, at: Date.now(), seen: Date.now() }]);
    beats.set(k, setInterval(stamp, BEAT_MS));
  };
  const unhold = () => { stop(); if (f) writePending(readPending().filter((p) => keyOf(p) !== k)); };
  hold();
  // Redo deletes the restored rows again (same ids, the same remove), but only where the caller says how the screen
  // takes them off again (`redoAfter`): `after` is Undo's local restore, and running it on redo would put them back.
  // A held file is held again before the delete, so letting the entry go afterwards still purges it.
  const redo = o.redoAfter ? async () => {
    hold();
    let again: unknown;
    try { again = await o.remove(); } catch (e) { unhold(); throw e; }
    try { await o.redoAfter?.(); } catch { /* the rows are gone; a local refresh failing does not undelete them */ }
    if (again === 'queued') throw new UndoRefused('That delete is queued for when the connection returns, so it has not happened yet.');
  } : undefined;
  pushUndo(o.label, async () => {
    await restoreRows(backup);
    unhold();
    await o.after?.();
  }, origin, f ? () => {
    stop();
    void purgeIfGone(f).then((done) => { if (done) writePending(readPending().filter((p) => keyOf(p) !== k)); });
  } : undefined, redo);
  return true;
}
