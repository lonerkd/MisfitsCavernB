import { supabase } from './client';

// The brain's memory (Global Brain layer 2): one person's decisions about
// the needs the project brain raised — dismissed, approved or deferred,
// with an optional reason. The database holds one row per person per need
// per project and lets a person touch only their own (the RLS is the
// boundary; these wrappers just speak for the signed-in person). B1's
// recommend() consumes the dismissed set this store feeds — see
// lib/brain/memory.ts for the derivation and the hook.

export type BrainDecisionKind = 'dismissed' | 'approved' | 'deferred';

export interface BrainDecision {
  need_id: string;
  decision: BrainDecisionKind;
  reason: string | null;
  created_at: string;
  updated_at: string;
}

/** My decisions on this project, oldest first — the log the brain explains itself from. */
export async function listMyBrainDecisions(projectId: string, userId: string): Promise<BrainDecision[]> {
  const { data, error } = await supabase
    .from('brain_decisions')
    .select('need_id, decision, reason, created_at, updated_at')
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .order('created_at');
  if (error) throw error;
  return (data ?? []) as BrainDecision[];
}

/** Record my call about a need (saying it again replaces the call — the row is the current one). */
export async function recordBrainDecision(
  projectId: string,
  needId: string,
  userId: string,
  decision: BrainDecisionKind,
  reason?: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('brain_decisions')
    .upsert(
      { project_id: projectId, need_id: needId, user_id: userId, decision, reason: reason ?? null },
      { onConflict: 'project_id,need_id,user_id' },
    );
  if (error) throw error;
}

/** Take my call back — the need can surface for me again. */
export async function clearBrainDecision(projectId: string, needId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('brain_decisions')
    .delete()
    .eq('project_id', projectId)
    .eq('need_id', needId)
    .eq('user_id', userId);
  if (error) throw error;
}
