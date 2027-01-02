import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';
import type { Database } from '@/lib/supabase/database.types';
import { templateSeed } from '@/lib/studio/boards';

// A place's mood board. A place is a `project_locations` row, and its `entities` twin has the same id (kept in step by a
// trigger), so `mood_boards.origin_entity_id` ties a board to the place by id: renaming the place keeps the board, and the
// board's own access (open, view, private) decides who sees it, since row security hides a board from anyone it excludes.

export type PlaceBoard = { id: string; name: string; access: string; folded_at: string | null };

/** The boards that start from this place, oldest first (only the ones the caller may see). */
export async function listPlaceBoards(projectId: string, placeId: string, db: SupabaseClient<Database> = supabase): Promise<PlaceBoard[]> {
  const { data, error } = await db.from('mood_boards').select('id, name, access, folded_at')
    .eq('project_id', projectId).eq('origin_entity_id', placeId).order('created_at');
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** A new Location-type board for a place, started with the template's note cards, tied to the place by id. */
export async function createPlaceBoard(
  projectId: string, userId: string, place: { id: string; name: string }, db: SupabaseClient<Database> = supabase,
): Promise<PlaceBoard> {
  const name = `${place.name.trim()} board`.slice(0, 120);
  const { data: board, error } = await db.from('mood_boards')
    .insert({ project_id: projectId, name, template: 'location', created_by: userId, origin_entity_id: place.id })
    .select('id, name, access, folded_at').single();
  if (error) throw new Error(error.message || 'Could not make the board');
  const seed = templateSeed('location');
  if (seed.length) {
    const { error: itemError } = await db.from('mood_board_items')
      .insert(seed.map((c, i) => ({ board_id: board.id, project_id: projectId, note: c.note, x: c.x, y: c.y, w: c.w, z: i, created_by: userId })));
    if (itemError) {
      // A board without its starting cards is still usable, but say so: the caller shows this as a failure to start cleanly.
      throw new Error(`The board was made, but its starting cards were not: ${itemError.message}`);
    }
  }
  return board;
}
