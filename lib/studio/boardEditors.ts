import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';

/** One grant: this person may edit this board even when its access keeps editing to people who shape the project. */
export interface BoardEditor { board_id: string; user_id: string }

/** The grants the caller can see: everyone's for people who shape the project, otherwise only their own. */
export async function listBoardEditors(projectId: string): Promise<BoardEditor[]> {
  const { data, error } = await supabase.from('mood_board_editors').select('board_id, user_id').eq('project_id', projectId);
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Let a person on the crew edit a board. Only people who shape the project may; the database refuses anyone else. */
export async function grantBoardEditor(projectId: string, boardId: string, userId: string): Promise<void> {
  const { error } = await supabase.from('mood_board_editors').insert({ project_id: projectId, board_id: boardId, user_id: userId });
  // A second press on a grant already there is not an error.
  if (error && error.code !== '23505') throw new Error(error.message);
}

export async function revokeBoardEditor(boardId: string, userId: string): Promise<void> {
  const { error } = await supabase.from('mood_board_editors').delete().eq('board_id', boardId).eq('user_id', userId);
  if (error) throw new Error(error.message);
}

/** The people who already edit any board by their role: the owner, leads and contributors. */
export async function listShapers(projectId: string, ownerId: string | null | undefined): Promise<Set<string>> {
  const { data, error } = await supabase.from('project_crew').select('user_id, role').eq('project_id', projectId);
  if (error) throw new Error(error.message);
  return new Set([...(ownerId ? [ownerId] : []), ...(data ?? []).filter((c) => c.role === 'lead' || c.role === 'contributor').map((c) => c.user_id)]);
}

/** The boards this person is granted, and, for people who shape the project, everyone's grants (to show and change). */
export function useBoardEditors(projectId: string, userId: string | null | undefined) {
  const [rows, setRows] = useState<BoardEditor[]>([]);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    try { setRows(await listBoardEditors(projectId)); setFailed(false); } catch { setFailed(true); }
  }, [projectId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the database, an external system
  useEffect(() => { void reload(); }, [reload]);
  const grantedBoards = new Set(rows.filter((r) => r.user_id === userId).map((r) => r.board_id));
  return { rows, grantedBoards, failed, reload };
}
