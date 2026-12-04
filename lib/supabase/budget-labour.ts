import { supabase } from './client';
import { labourAmount, type LabourRow } from '@/lib/studio/labour';

const failing = (error: { code?: string; message?: string }, fallback: string) =>
  Object.assign(new Error(fallback), { code: error.code });

export interface CrewRate { user_id: string; craft: string | null; day_rate: number | null; status: string | null }
export interface CastingLink { character_name: string; crew_user_id: string }

/** The project's crew rows with their day rates (money slice 2), for the labour plan. */
export async function listCrewRates(projectId: string): Promise<CrewRate[]> {
  const { data, error } = await supabase.from('project_crew')
    .select('user_id, craft, day_rate, status').eq('project_id', projectId);
  if (error) throw failing(error, 'Could not load the crew rates.');
  return (data ?? []).map((r) => ({ ...r, day_rate: r.day_rate == null ? null : Number(r.day_rate) }));
}

/** Each craft's default day rate, the fallback when a person has no rate of their own. */
export async function listCraftDefaults(): Promise<Array<{ name: string; default_day_rate: number | null }>> {
  const { data, error } = await supabase.from('crafts').select('name, default_day_rate').order('position');
  if (error) throw failing(error, 'Could not load the craft rates.');
  return (data ?? []).map((r) => ({ ...r, default_day_rate: r.default_day_rate == null ? null : Number(r.default_day_rate) }));
}

/** Who plays whom: a character's name to the crew user who plays them, so the day out of days can price a person. */
export async function listCastings(projectId: string): Promise<CastingLink[]> {
  const { data, error } = await supabase.from('character_castings')
    .select('character_name, crew_user_id').eq('project_id', projectId);
  if (error) throw failing(error, 'Could not load who plays whom.');
  return data ?? [];
}

/** Sets a person's day rate on their crew row (null clears it back to the craft default). */
export async function setCrewDayRate(projectId: string, userId: string, rate: number | null): Promise<void> {
  const { error } = await supabase.from('project_crew').update({ day_rate: rate }).eq('project_id', projectId).eq('user_id', userId);
  if (error) throw failing(error, 'Could not save the day rate.');
}

export const labourCategory = (name: string) => `Labour · ${name}`;

/**
 * Writes the labour plan into the budget as `kind = 'labour'` lines, one per rated person who works at least a day,
 * keyed by the person's name (the breakdown sync's prefix idiom). Lines for people no longer in the plan — left the
 * crew, lost their rate, or down to zero days — are removed; a changed schedule rewrites the factors, so the budget's
 * labour is the schedule's labour. Unrated people get no line: their days are shown in Money, never priced at zero.
 */
export async function syncLabourLines(
  projectId: string,
  userId: string | null,
  rows: ReadonlyArray<LabourRow>,
): Promise<{ added: number; updated: number; removed: number }> {
  const { data: existing, error } = await supabase.from('budget_items')
    .select('id, category, lab_person, lab_days, lab_rate, amount')
    .eq('project_id', projectId).eq('kind', 'labour');
  if (error) throw failing(error, 'Could not read the labour lines.');
  const byPerson = new Map((existing ?? []).map((l) => [l.lab_person ?? l.category.replace(/^Labour · /, ''), l]));
  const desired = rows.filter((r) => r.rate != null && r.days > 0);
  const keep = new Set<string>();
  let added = 0, updated = 0, removed = 0;
  for (const r of desired) {
    keep.add(r.name);
    const amount = labourAmount(r.days, r.rate);
    const found = byPerson.get(r.name);
    if (!found) {
      const { error: e } = await supabase.from('budget_items').insert({
        project_id: projectId, created_by: userId, category: labourCategory(r.name), kind: 'labour',
        lab_person: r.name, lab_days: r.days, lab_rate: r.rate, amount,
        description: r.craft ?? '',
      });
      if (e) throw failing(e, 'Could not add the labour lines.');
      added += 1;
    } else if (Number(found.lab_days) !== r.days || Number(found.lab_rate) !== Number(r.rate) || Number(found.amount) !== amount) {
      const { error: e } = await supabase.from('budget_items')
        .update({ lab_days: r.days, lab_rate: r.rate, amount, category: labourCategory(r.name), lab_person: r.name })
        .eq('id', found.id);
      if (e) throw failing(e, 'Could not update the labour lines.');
      updated += 1;
    }
  }
  for (const l of existing ?? []) {
    const person = l.lab_person ?? l.category.replace(/^Labour · /, '');
    if (!keep.has(person)) {
      const { error: e } = await supabase.from('budget_items').delete().eq('id', l.id);
      if (e) throw failing(e, 'Could not remove a stale labour line.');
      removed += 1;
    }
  }
  return { added, updated, removed };
}
