import { supabase } from '@/lib/supabase/client';

export type BranchedBoard = { id: string; name: string; folded_at: string | null };

/** The boards started from a thing with "Branch from here", oldest first. RLS leaves out the ones the caller cannot see. */
export async function listBoardsBranchedFrom(projectId: string, entityId: string): Promise<BranchedBoard[]> {
  const { data, error } = await supabase.from('mood_boards').select('id, name, folded_at').eq('project_id', projectId).eq('origin_entity_id', entityId).order('created_at');
  if (error) throw new Error(error.message);
  return data ?? [];
}
