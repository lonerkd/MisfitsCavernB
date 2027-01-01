import { supabase } from './client';

/** The dates of a project's shoot days (null for a day with none yet). Throws when the read fails. */
export async function listShootDates(projectId: string): Promise<Array<string | null>> {
  const { data, error } = await supabase.from('shoot_days').select('shoot_date').eq('project_id', projectId);
  if (error) throw error;
  return (data ?? []).map((r) => r.shoot_date);
}
