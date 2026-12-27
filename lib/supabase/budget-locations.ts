import { supabase } from './client';
import { captureRows, restoreRows, type RowsBackup } from '@/lib/os/undo-rows';
import { LOCATION_GROUP, LOCATION_PREFIX, locationSyncDiff, type LocationCostPlan } from '@/lib/studio/location-costs';

const failing = (error: { code?: string; message?: string }, fallback: string) =>
  Object.assign(new Error(fallback), { code: error.code });

const REFUSED = 'The budget was not changed: you don’t have “Edit the budget” on this project.';

/**
 * Makes the budget's `Locations · …` lines equal the plan: one line per priced place, changed in place, and a line removed
 * when its place lost its cost or its record. Other lines are never touched. A refused write comes back as no rows and no
 * error, so each write asks for the row back and says so when it did not change.
 *
 * `undo` (absent when nothing changed, or a removed line could not be read first) puts the budget back as it was.
 */
export async function syncLocationLines(
  projectId: string,
  userId: string | null,
  plan: LocationCostPlan,
): Promise<{ added: number; updated: number; removed: number; undo?: () => Promise<void> }> {
  const { data: existing, error } = await supabase.from('budget_items')
    .select('id, category, amount').eq('project_id', projectId).like('category', `${LOCATION_PREFIX}%`);
  if (error) throw failing(error, 'Couldn’t read the location lines.');
  const diff = locationSyncDiff(existing ?? [], plan);

  let canUndo = true;
  const backups: RowsBackup[] = [];
  for (const l of diff.remove) {
    const b = await captureRows([
      { table: 'budget_items', column: 'id', value: l.id },
      { table: 'budget_item_fringes', column: 'budget_item_id', value: l.id, orderBy: 'fringe_id' },
      { table: 'expenses', column: 'budget_item_id', value: l.id, relink: true },
      { table: 'jobs', column: 'budget_item_id', value: l.id, relink: true },
    ]);
    if (b) backups.push(b); else canUndo = false;
  }

  const addedIds: string[] = [];
  for (const l of diff.add) {
    const { data, error: e } = await supabase.from('budget_items').insert({
      project_id: projectId, created_by: userId, category: l.category, description: LOCATION_GROUP, amount: l.amount, above_the_line: false,
    }).select('id').single();
    if (e) throw failing(e, 'Couldn’t add the location lines.');
    if (data) addedIds.push(data.id);
  }
  for (const c of diff.change) {
    const { data, error: e } = await supabase.from('budget_items').update({ amount: c.amount }).eq('id', c.id).select('id');
    if (e) throw failing(e, 'Couldn’t update the location lines.');
    if (!data?.length) throw new Error(REFUSED);
  }
  for (const r of diff.remove) {
    const { data, error: e } = await supabase.from('budget_items').delete().eq('id', r.id).select('id');
    if (e) throw failing(e, 'Couldn’t remove a location line.');
    if (!data?.length) throw new Error(REFUSED);
  }

  const added = diff.add.length, updated = diff.change.length, removed = diff.remove.length;
  if (!canUndo || added + updated + removed === 0) return { added, updated, removed };
  const undo = async () => {
    const restored: string[] = [];
    try {
      for (const b of backups) { await restoreRows(b); restored.push(...(b.tables[0]?.rows ?? []).map((r) => String(r.id))); }
    } catch (e) {
      if (restored.length) await supabase.from('budget_items').delete().in('id', restored);
      throw e;
    }
    for (const c of diff.change) {
      const { error: e } = await supabase.from('budget_items').update({ amount: c.was }).eq('id', c.id).eq('amount', c.amount);
      if (e) throw failing(e, 'Couldn’t put a location line back as it was.');
    }
    if (addedIds.length) {
      const { error: e } = await supabase.from('budget_items').delete().in('id', addedIds);
      if (e) throw failing(e, 'Couldn’t take out the location lines that were added.');
    }
  };
  return { added, updated, removed, undo };
}
