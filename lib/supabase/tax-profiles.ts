import { supabase } from './client';
import type { Tables } from '@/lib/supabase/database.types';
import { creditCategory } from '@/lib/studio/tax';

export type TaxProfile = Tables<'tax_profiles'>;

const failing = (error: { code?: string; message?: string }, fallback: string) =>
  Object.assign(new Error(fallback), { code: error.code });

/** The tax jurisdiction profiles (money slice 4): a catalogue anyone signed in reads, an admin keeps. */
export async function listTaxProfiles(): Promise<TaxProfile[]> {
  const { data, error } = await supabase.from('tax_profiles').select('*').order('name');
  if (error) throw failing(error, 'Could not load the tax profiles.');
  return data ?? [];
}

/** Sets the project's currency (an ISO code); every total in Money is read in it. */
export async function setProjectCurrency(projectId: string, currency: string): Promise<void> {
  const { error } = await supabase.from('projects').update({ currency }).eq('id', projectId);
  if (error) throw failing(error, 'Could not change the currency.');
}

/**
 * Writes a tax credit into the budget as a negative line under its own category (`Tax credit · <profile>`), or takes
 * the line out when the credit has fallen to zero. Returns what happened, for the toast.
 */
export async function syncCreditLine(
  projectId: string,
  userId: string | null,
  profileName: string,
  credit: number,
): Promise<'added' | 'updated' | 'removed' | 'none'> {
  const category = creditCategory(profileName);
  const { data: existing, error } = await supabase.from('budget_items')
    .select('id, amount').eq('project_id', projectId).eq('category', category).eq('kind', 'line').limit(1);
  if (error) throw failing(error, 'Could not read the tax credit line.');
  const found = existing?.[0];
  if (credit <= 0) {
    if (!found) return 'none';
    const { error: e } = await supabase.from('budget_items').delete().eq('id', found.id);
    if (e) throw failing(e, 'Could not remove the tax credit line.');
    return 'removed';
  }
  const amount = -Math.abs(credit);
  if (!found) {
    const { error: e } = await supabase.from('budget_items')
      .insert({ project_id: projectId, created_by: userId, category, kind: 'line', amount });
    if (e) throw failing(e, 'Could not add the tax credit line.');
    return 'added';
  }
  if (Number(found.amount) === amount) return 'none';
  const { error: e } = await supabase.from('budget_items').update({ amount }).eq('id', found.id);
  if (e) throw failing(e, 'Could not update the tax credit line.');
  return 'updated';
}
