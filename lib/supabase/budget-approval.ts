import { supabase } from './client';

/** Who approved: their username, or null when the profile cannot be read (the sentence then names nobody). */
export async function budgetApproverName(userId: string): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').select('username').eq('id', userId).maybeSingle();
  return error ? null : data?.username ?? null;
}

/** The owner approves the budget, or withdraws the approval. The database stamps who, when and the figures; only the owner's update reaches the row. */
export async function setBudgetApproved(projectId: string, approve: boolean): Promise<void> {
  const { data, error } = await supabase.from('projects').update({ budget_approved_at: approve ? new Date().toISOString() : null }).eq('id', projectId).select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('Only the project owner can approve the budget.');
}
