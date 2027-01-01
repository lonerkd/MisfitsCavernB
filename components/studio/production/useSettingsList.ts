'use client';

// One place for the production views that keep a list of records (Camera reports, Costumes, Permits, ...). Each record is its
// own database row (`production_records`), so any crew member can save in their tool and two people never overwrite each other's
// list; the list refreshes when anyone changes it. A failed save TELLS the person; deleting asks first. Views keep their
// shape: `save(nextList)` writes only what changed. `canWrite` says whether this person saves here (their department's tools,
// the owner and leads everywhere): a view hides its Add, edit and delete controls when it is false and shows `ReadOnlyNote`.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { undoPlan } from '@/lib/studio/record-undo';
import { enqueue, flushQueue, isNetworkFailure, readQueue } from '@/lib/studio/record-queue';
import { deleteRecords, listRecords, myRecordKinds, subscribeToRecords, upsertRecords, type RecordItem, type RecordKind } from '@/lib/supabase/productionRecords';
import type { ProjectSettings } from '@/lib/types/settings';
import { useStudio } from '../StudioContext';
import { useRecordFind } from '../toolFind';

/** The settings keys that hold a list of records, each with an `id`. */
export type SettingsListKey =
  | 'safety' | 'comms' | 'gear' | 'wraps' | 'rehearsals' | 'scouts' | 'directorNotes' | 'risks'
  | 'cameraReports' | 'soundReports' | 'vfxShots' | 'costumes' | 'permits' | 'scriptNotes' | 'purchaseOrders'
  | 'mediaOffloads' | 'makeup' | 'stills' | 'extras' | 'editorial' | 'claims' | 'cues' | 'spotting';

export type SettingsListItem<K extends SettingsListKey> = NonNullable<ProjectSettings[K]> extends Array<infer T> ? T : never;

/** Why someone reads a tool they cannot save in: crew save in their own department's tools (owner decision, 2026-12-05). */
export const NOT_YOURS = 'You can read this tool. Saving here is for the owner, leads, the production office and this tool’s department; if you work in it, ask the owner to add your craft.';
/** A viewer, or someone who saves in no tool of this project: a craft would not change it. */
export const READ_ONLY = 'You can read this tool. Only the owner and crew who shape the project save here; ask the owner if you should.';
/** Purchase orders and claims follow the budget, not the department. */
export const MONEY_ONLY = 'You can read this tool. Purchase orders and claims are saved by people who hold the budget; ask the owner if you should.';
/** Only Safety is open: the person's craft is named but maps to no department that saves here (or to none with kinds),
 * so the database lets them write Safety alone (can_write_record) rather than nothing. */
export const SAFETY_ONLY = 'You can read this tool. Your craft is not mapped to this tool’s department (or is not mapped at all), so only Safety is open to you; ask the owner to check your craft’s department (Admin › Record departments) or to add your craft.';
const MONEY_KINDS = new Set(['purchaseOrders', 'claims']);

/** The reason this person reads but does not save here, from what they may write on the project. */
export function readOnlyReason(key: string, kinds: Set<string>): string {
  if (kinds.size === 0) return READ_ONLY;
  if (MONEY_KINDS.has(key)) return MONEY_ONLY;
  if (kinds.size === 1 && kinds.has('safety')) return SAFETY_ONLY;
  return NOT_YOURS;
}

/** What to tell the person. The database's refusal is a plain object (not an Error): a permission refusal says so, never "check your connection". */
export function saveFailureMessage(e: unknown): string {
  const err = (e ?? {}) as { message?: unknown; code?: unknown };
  const message = typeof err.message === 'string' ? err.message : '';
  if (err.code === '42501' || /row-level security|permission denied/i.test(message)) {
    return NOT_YOURS;
  }
  return message || 'Could not save. Check your connection and try again.';
}

/** What the server has, with this device's not-yet-sent changes laid over it, so an offline save does not vanish on a refresh. */
function withQueued<T extends { id: string }>(rows: T[], projectId: string, kind: string): T[] {
  const mine = readQueue().filter((c) => c.projectId === projectId && c.kind === kind);
  if (mine.length === 0) return rows;
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const c of mine) { if (c.record) byId.set(c.id, c.record as unknown as T); else byId.delete(c.id); }
  return [...byId.values()];
}

/** `find: false` for a panel that only reads another tool's list (it must not become that tool's search). */
export function useSettingsList<K extends SettingsListKey>(key: K, opts: { find?: boolean } = {}) {
  type Item = SettingsListItem<K> & { id: string };
  const { project } = useStudio();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [items, setItems] = useState<Item[]>([]);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  // Whether this person may save in this tool: undefined while still asking, null when they may, the reason when they may not.
  // Unknown is NOT yes: showing the Add form and then taking it away when the answer lands (the records-links nightly,
  // 2026-12-06) detaches the very control a person — or a spec — is using. The form arrives with the answer instead;
  // a failed question still counts as yes (the database refuses, and says so).
  // Asked again when the tab comes back into focus (the owner may have named their craft meanwhile).
  const [why, setWhy] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    const ask = () => myRecordKinds(project.id).then((k) => { if (live) setWhy(k.has(key) ? null : readOnlyReason(key, k)); }, () => { if (live) setWhy(null); });
    void ask();
    window.addEventListener('focus', ask);
    return () => { live = false; window.removeEventListener('focus', ask); };
  }, [project.id, key]);
  const canWrite = why === null;

  useEffect(() => {
    let live = true;
    listRecords(project.id, key).then(
      (rows) => { if (live) setItems(withQueued(rows as Item[], project.id, key)); },
      (e) => { if (live) toast(saveFailureMessage(e) || 'Could not load this list.', 'error'); },
    );
    return () => { live = false; };
  }, [project.id, key, tick, toast]);

  // Send what was saved offline, now and whenever the connection comes back.
  useEffect(() => {
    let alive = true;
    const flush = () => {
      if (readQueue().length === 0) return;
      void flushQueue({ upsert: (p, k, r) => upsertRecords(p, k as RecordKind, r as unknown as RecordItem[]), remove: (p, k, ids) => deleteRecords(p, k as RecordKind, ids) }).then((r) => {
        if (!alive) return;
        if (r.sent > 0) { toast(r.sent === 1 ? 'Sent the change saved offline.' : `Sent ${r.sent} changes saved offline.`, 'success'); reload(); }
        for (const x of r.refused) toast(`A change saved offline was refused: ${saveFailureMessage({ message: x.message })}`, 'error');
      });
    };
    flush();
    window.addEventListener('online', flush);
    return () => { alive = false; window.removeEventListener('online', flush); };
  }, [toast, reload]);

  useEffect(() => subscribeToRecords(project.id, key, () => { if (!busy.current) reload(); }), [project.id, key, reload]);

  /** Saves the list: new and changed records are written, records missing from it are removed. True when saved. */
  /** `undoable: false` for a write that is itself an undo. */
  const save = useCallback(async (next: Item[], opts: { undoable?: boolean } = {}): Promise<boolean> => {
    if (why) { toast(why, 'error'); return false; }
    if (busy.current) { toast('Still saving the last change. Try again in a moment.', 'info'); return false; }
    busy.current = true;
    setSaving(true);
    const origin = undoOrigin(); // where the save is made, taken before the first await
    try {
      const before = new Map(items.map((i) => [i.id, JSON.stringify(i)]));
      const changed = next.filter((i) => before.get(i.id) !== JSON.stringify(i)) as unknown as RecordItem[];
      const nextIds = new Set(next.map((i) => i.id));
      const gone = items.filter((i) => !nextIds.has(i.id)).map((i) => i.id);
      await upsertRecords(project.id, key, changed);
      await deleteRecords(project.id, key, gone);
      setItems(next);
      const plan = opts.undoable === false ? null : undoPlan(items, next);
      if (plan) {
        pushUndo(plan.label, async () => {
          await upsertRecords(project.id, key, plan.restore as unknown as RecordItem[]);
          await deleteRecords(project.id, key, plan.drop);
          reload();
        }, origin, undefined, async () => {
          // The save itself, from the same captured diff: changed and added records back as saved, removed ones off again.
          await upsertRecords(project.id, key, changed);
          await deleteRecords(project.id, key, gone);
          reload();
        });
      }
      return true;
    } catch (e) {
      if (isNetworkFailure(e)) {
        // No connection: keep the change on this device and send it when it is back, as the script editor does.
        const was = new Map(items.map((i) => [i.id, JSON.stringify(i)]));
        const nextIds = new Set(next.map((i) => i.id));
        const queued = enqueue(project.id, key, next.filter((i) => was.get(i.id) !== JSON.stringify(i)) as unknown as Array<{ id: string } & Record<string, unknown>>, items.filter((i) => !nextIds.has(i.id)).map((i) => i.id));
        if (queued) { setItems(next); toast('No connection. Saved on this device; it will send when you are back online.', 'info'); return true; }
      }
      toast(saveFailureMessage(e), 'error');
      reload();
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }, [project.id, key, items, toast, reload, why]);

  /** Asks first, then removes the record; Ctrl/⌘ Z brings it back. */
  const remove = useCallback(async (id: string, what = 'this entry'): Promise<boolean> => {
    const ok = await confirm({ title: 'Delete?', message: `Delete ${what}? Ctrl/⌘ Z brings it back.`, confirmLabel: 'DELETE', danger: true });
    if (!ok) return false;
    return save(items.filter((i) => i.id !== id));
  }, [confirm, save, items]);

  // The records that match what the person typed in the tool's search box (all of them when it is empty); views draw this.
  const { shown } = useRecordFind(items as unknown as Array<Record<string, unknown>>, opts.find !== false);
  return { items, shown: shown as unknown as Item[], save, remove, saving, canWrite, readOnlyReason: why ?? null };
}
