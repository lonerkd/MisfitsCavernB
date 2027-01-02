// Which shoot days already have a sent call sheet (BACKLOG 3.88 slice 14b): the review list warns before a drafted
// change to such a day's date is applied, since applying changes the date on a sheet people already have. Read under
// the reviewer's own session, so a sheet they cannot see is not counted.
import { supabase } from './client';

export async function shootDaysWithSentSheets(projectId: string, dayIds: readonly string[]): Promise<Set<string>> {
  if (!dayIds.length) return new Set();
  const r = await supabase.from('call_sheets').select('shoot_day_id').eq('project_id', projectId)
    .in('shoot_day_id', [...new Set(dayIds)]).not('issued_at', 'is', null);
  if (r.error) return new Set();
  return new Set((r.data ?? []).map((x) => x.shoot_day_id).filter((x): x is string => !!x));
}
