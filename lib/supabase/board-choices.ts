// The open project's boards for Drop on canvas (the search's "To board"): only what the choice shows. Row security
// leaves out the boards this person may not see.
import { supabase } from './client';
import type { BoardChoice } from '@/lib/search/to-board';

export async function listBoardChoices(projectId: string): Promise<BoardChoice[]> {
  const { data, error } = await supabase.from('mood_boards').select('id, name, folded_at, updated_at').eq('project_id', projectId);
  if (error) throw new Error(error.message || 'Could not read the project’s boards');
  return data ?? [];
}
