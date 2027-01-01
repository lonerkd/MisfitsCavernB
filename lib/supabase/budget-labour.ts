import { supabase } from './client';
import { captureRows, restoreRows, type RowsBackup } from '@/lib/os/undo-rows';
import { UndoRefused } from '@/lib/os/undo';
import { labourAmount, type LabourRow } from '@/lib/studio/labour';

const failing = (error: { code?: string; message?: string }, fallback: string) =>
  Object.assign(new Error(fallback), { code: error.code });

export interface CrewRate { user_id: string; craft: string | null; day_rate: number | null; status: string | null }
export interface CastingLink { character_id?: string | null; character_name: string; crew_user_id: string }

/** The project's crew rows with their day rates (money slice 2), for the labour plan. */
export async function listCrewRates(projectId: string): Promise<CrewRate[]> {
  const { data, error } = await supabase.from('project_crew')
    .select('user_id, craft, day_rate, status').eq('project_id', projectId);
  if (error) throw failing(error, 'Couldn’t load the crew rates.');
  return (data ?? []).map((r) => ({ ...r, day_rate: r.day_rate == null ? null : Number(r.day_rate) }));
}

/** Each craft's default day rate, the fallback when a person has no rate of their own. */
export async function listCraftDefaults(): Promise<Array<{ name: string; default_day_rate: number | null }>> {
  const { data, error } = await supabase.from('crafts').select('name, default_day_rate').order('position');
  if (error) throw failing(error, 'Couldn’t load the craft rates.');
  return (data ?? []).map((r) => ({ ...r, default_day_rate: r.default_day_rate == null ? null : Number(r.default_day_rate) }));
}

/** Who plays whom: a character's name to the crew user who plays them, so the day out of days can price a person. */
export async function listCastings(projectId: string): Promise<CastingLink[]> {
  const { data, error } = await supabase.from('character_castings')
    .select('character_id, character_name, crew_user_id').eq('project_id', projectId);
  if (error) throw failing(error, 'Couldn’t load who plays whom.');
  return data ?? [];
}

/** Sets a person's day rate on their crew row (null clears it back to the craft default). */
export async function setCrewDayRate(projectId: string, userId: string, rate: number | null): Promise<void> {
  const { error } = await supabase.from('project_crew').update({ day_rate: rate }).eq('project_id', projectId).eq('user_id', userId);
  if (error) throw failing(error, 'Couldn’t save the day rate.');
}

export const labourCategory = (name: string) => `Labour · ${name}`;

/**
 * Writes the labour plan into the budget as `kind = 'labour'` lines, one per rated person who works at least a day,
 * keyed by the person's name (the breakdown sync's prefix idiom). Lines for people no longer in the plan — left the
 * crew, lost their rate, or down to zero days — are removed; a changed schedule rewrites the factors, so the budget's
 * labour is the schedule's labour. Unrated people get no line: their days are shown in Money, never priced at zero.
 *
 * `undo` (absent when nothing changed, or when a removed line could not be read first) puts the budget back as it was: the
 * lines it removed come back under their own ids with what pointed at them, the ones it changed get their old figures back
 * (only if nobody changed them since), the ones it added go.
 */
export async function syncLabourLines(
  projectId: string,
  userId: string | null,
  rows: ReadonlyArray<LabourRow>,
): Promise<{ added: number; updated: number; removed: number; undo?: () => Promise<void> }> {
  const { data: existing, error } = await supabase.from('budget_items')
    .select('id, category, lab_person, lab_days, lab_rate, amount')
    .eq('project_id', projectId).eq('kind', 'labour');
  if (error) throw failing(error, 'Couldn’t read the labour lines.');
  const byPerson = new Map((existing ?? []).map((l) => [l.lab_person ?? l.category.replace(/^Labour · /, ''), l]));
  const desired = rows.filter((r) => r.rate != null && r.days > 0);
  const keep = new Set(desired.map((r) => r.name));
  const stale = (existing ?? []).filter((l) => !keep.has(l.lab_person ?? l.category.replace(/^Labour · /, '')));
  // Read what a removal will take before any write, so a line that cannot be read first means no Undo is offered at all.
  let canUndo = true;
  const backups: RowsBackup[] = [];
  for (const l of stale) {
    const b = await captureRows([
      { table: 'budget_items', column: 'id', value: l.id },
      { table: 'budget_item_fringes', column: 'budget_item_id', value: l.id, orderBy: 'fringe_id' },
      { table: 'expenses', column: 'budget_item_id', value: l.id, relink: true },
      { table: 'jobs', column: 'budget_item_id', value: l.id, relink: true },
    ]);
    if (b) backups.push(b); else canUndo = false;
  }
  const addedIds: string[] = [];
  const changed: Array<{ id: string; was: { category: string; lab_person: string | null; lab_days: number | null; lab_rate: number | null; amount: number | null }; wrote: { lab_days: number; lab_rate: number; amount: number } }> = [];
  let added = 0, updated = 0, removed = 0;
  for (const r of desired) {
    const amount = labourAmount(r.days, r.rate);
    const found = byPerson.get(r.name);
    if (!found) {
      const { data: made, error: e } = await supabase.from('budget_items').insert({
        project_id: projectId, created_by: userId, category: labourCategory(r.name), kind: 'labour',
        lab_person: r.name, lab_days: r.days, lab_rate: r.rate, amount,
        description: r.craft ?? '',
      }).select('id').single();
      if (e) throw failing(e, 'Couldn’t add the labour lines.');
      if (made) addedIds.push(made.id);
      added += 1;
    } else if (Number(found.lab_days) !== r.days || Number(found.lab_rate) !== Number(r.rate) || Number(found.amount) !== amount) {
      const { error: e } = await supabase.from('budget_items')
        .update({ lab_days: r.days, lab_rate: r.rate, amount, category: labourCategory(r.name), lab_person: r.name })
        .eq('id', found.id);
      if (e) throw failing(e, 'Couldn’t update the labour lines.');
      changed.push({ id: found.id, was: { category: found.category, lab_person: found.lab_person, lab_days: found.lab_days, lab_rate: found.lab_rate, amount: found.amount }, wrote: { lab_days: r.days, lab_rate: Number(r.rate), amount } });
      updated += 1;
    }
  }
  for (const l of stale) {
    const { error: e } = await supabase.from('budget_items').delete().eq('id', l.id);
    if (e) throw failing(e, 'Couldn’t remove a stale labour line.');
    removed += 1;
  }
  if (!canUndo || added + updated + removed === 0) return { added, updated, removed };
  const undo = async () => {
    // Put back first: if a removed line is already back, nothing else is touched. A person whose line was written again since has
    // one now (under a new id), and putting the old one back would price them twice.
    if (stale.length) {
      const { data: now, error: readErr } = await supabase.from('budget_items').select('lab_person, category').eq('project_id', projectId).eq('kind', 'labour');
      if (readErr) throw failing(readErr, 'Couldn’t check the labour lines.');
      const have = new Set((now ?? []).map((l) => l.lab_person ?? l.category.replace(/^Labour · /, '')));
      if (stale.some((l) => have.has(l.lab_person ?? l.category.replace(/^Labour · /, '')))) throw new UndoRefused('A labour line for that person has been written again since, so the old one wasn’t put back.');
    }
    const restored: BackupHead[] = [];
    try {
      for (const b of backups) { await restoreRows(b); restored.push(headIds(b)); }
    } catch (e) {
      const ids = restored.flat();
      if (ids.length) await supabase.from('budget_items').delete().in('id', ids);
      throw e;
    }
    for (const c of changed) {
      const { error: e } = await supabase.from('budget_items').update(c.was as never).eq('id', c.id)
        .eq('lab_days', c.wrote.lab_days).eq('lab_rate', c.wrote.lab_rate).eq('amount', c.wrote.amount);
      if (e) throw failing(e, 'Couldn’t put a labour line back as it was.');
    }
    if (addedIds.length) {
      const { error: e } = await supabase.from('budget_items').delete().in('id', addedIds);
      if (e) throw failing(e, 'Couldn’t take out the labour lines that were added.');
    }
  };
  return { added, updated, removed, undo };
}

type BackupHead = string[];
const headIds = (b: RowsBackup): BackupHead => (b.tables[0]?.rows ?? []).map((r) => String(r.id));
