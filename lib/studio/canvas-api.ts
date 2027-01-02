// The canvas's reads and writes (migration 20261219081500_board_canvas_and_tangents.sql). Row security decides who may:
// the board's access (open: everyone on the project; view and private: people who shape the project) covers its cards
// and frames; a line is a link of the project (anyone on it draws one; the person who drew it, or someone who shapes
// the project, takes it away). Pure parts: ./canvas.ts.

import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';
import type { Database, Tables } from '@/lib/supabase/database.types';
import { useLiveRows } from './live';
import { SIZES, nextSpot } from './boards';
import { branchName, parentBoardFor, type FoldCard, type SeedCard } from './canvas';

export type MoodBoardGroup = Tables<'mood_board_groups'>;
type Board = Tables<'mood_boards'>;
type Card = Tables<'mood_board_items'>;

const fail = (error: { message: string } | null, fallback: string) => { if (error) throw new Error(error.message || fallback); };

/** The canvas's calls on a given client (the app's, or a persona's in tests/integration). */
export function createCanvasApi(db: SupabaseClient<Database>) {
  async function listBoardGroups(projectId: string): Promise<MoodBoardGroup[]> {
    const { data, error } = await db.from('mood_board_groups').select('*').eq('project_id', projectId).order('created_at');
    fail(error, 'Could not load the frames');
    return data ?? [];
  }


  /** Put things the project keeps (entity ids) on a board, each in the next free spot, above what is there. */
  async function addBoardThings(board: Pick<Board, 'id' | 'project_id'>, userId: string, entityIds: readonly string[], existing: readonly Card[]): Promise<Card[]> {
    return addCards(board, userId, entityIds.map((entity_id) => ({ entity_id })), existing);
  }

  /** Put people (profile ids) on a board. */
  async function addBoardPeople(board: Pick<Board, 'id' | 'project_id'>, userId: string, personIds: readonly string[], existing: readonly Card[]): Promise<Card[]> {
    return addCards(board, userId, personIds.map((person_id) => ({ person_id })), existing);
  }

  /**
   * Drop on canvas: put one found thing or Library item on a board, in the next free spot of what is on it now (read
   * fresh, since the board may not be open here). Row security decides whether this person may add to the board.
   */
  async function placeOnBoard(board: Pick<Board, 'id' | 'project_id'>, userId: string, card: { entity_id: string } | { media_id: string }): Promise<Card> {
    const { data, error } = await db.from('mood_board_items').select('x, y, w, z').eq('board_id', board.id);
    fail(error, 'Could not read the board');
    const [row] = await addCards(board, userId, [card], data ?? []);
    if (!row) throw new Error('Could not put that on the board');
    return row;
  }

  async function addCards(board: Pick<Board, 'id' | 'project_id'>, userId: string, what: Array<{ entity_id?: string; person_id?: string; media_id?: string }>, existing: readonly Pick<Card, 'x' | 'y' | 'w' | 'z'>[]): Promise<Card[]> {
    if (!what.length) return [];
    const placed = existing.map((c) => ({ x: c.x, y: c.y, w: c.w }));
    let z = existing.reduce((m, c) => Math.max(m, c.z), 0);
    const w = SIZES.small;
    const rows = what.map((t) => {
      const spot = nextSpot(placed, w);
      placed.push({ ...spot, w });
      return { board_id: board.id, project_id: board.project_id, ...t, ...spot, w, z: ++z, created_by: userId };
    });
    const { data, error } = await db.from('mood_board_items').insert(rows).select('*');
    if (error) throw new Error(error.code === '23505' ? 'That is already on this board.' : error.code === '42501' ? 'Only someone who may edit this board can add to it.' : error.message);
    return data ?? [];
  }

  /** Move several cards at once (a frame and what is in it); every one is saved or the first error is thrown. */
  async function moveCards(moves: ReadonlyArray<{ id: string; x: number; y: number; group_id?: string | null }>): Promise<Card[]> {
    const out = await Promise.all(moves.map(async ({ id, ...patch }) => {
      const { data, error } = await db.from('mood_board_items').update(patch).eq('id', id).select('*').single();
      fail(error, 'Could not move a card');
      return data as Card;
    }));
    return out;
  }

  async function setCardGroup(itemId: string, groupId: string | null): Promise<Card> {
    const { data, error } = await db.from('mood_board_items').update({ group_id: groupId }).eq('id', itemId).select('*').single();
    fail(error, 'Could not change the frame');
    return data as Card;
  }

  /**
   * Make a note card a thing so it can be linked (3.80 D): the note becomes an Idea in the project (its first line the name, the
   * whole text in its notes) and the card stands for it. Two writes, so a failure of the second leaves the idea (real, in Things)
   * and says so; the card keeps its note until the swap lands.
   */
  async function noteToIdea(projectId: string, card: Pick<Card, 'id' | 'note'>): Promise<Card> {
    const text = (card.note ?? '').trim();
    if (!text) throw new Error('That card has no note to make into a thing.');
    const label = (text.split('\n')[0] || text).slice(0, 200);
    const made = await db.from('project_items').insert({ project_id: projectId, kind: 'idea', label, fields: { status: 'Loose', notes: text } }).select('id').single();
    fail(made.error, 'Could not make an idea from the note');
    const { data, error } = await db.from('mood_board_items').update({ note: null, entity_id: made.data!.id }).eq('id', card.id).select('*').single();
    if (error) throw new Error(`The idea was made (it is in Things), but the card could not point to it: ${error.message}`);
    return data as Card;
  }

  const cleanLabel = (label: string) => {
    const l = label.trim().replace(/\s+/g, ' ');
    if (!l) throw new Error('Give the frame a name.');
    return l.slice(0, 80);
  };

  /** Draw a frame and put the given cards in it. */
  async function addBoardGroup(board: Pick<Board, 'id' | 'project_id'>, userId: string, label: string, rect: { x: number; y: number; w: number; h: number }, memberIds: readonly string[]): Promise<{ group: MoodBoardGroup; cards: Card[] }> {
    const { data, error } = await db.from('mood_board_groups').insert({ board_id: board.id, project_id: board.project_id, label: cleanLabel(label), ...rect, created_by: userId }).select('*').single();
    fail(error, 'Could not make the frame');
    const group = data as MoodBoardGroup;
    const cards = memberIds.length ? await Promise.all(memberIds.map((id) => setCardGroup(id, group.id))) : [];
    return { group, cards };
  }

  async function updateBoardGroup(id: string, patch: Partial<Pick<MoodBoardGroup, 'label' | 'x' | 'y' | 'w' | 'h'>>): Promise<MoodBoardGroup> {
    const next = { ...patch, ...(patch.label !== undefined ? { label: cleanLabel(patch.label) } : {}) };
    const { data, error } = await db.from('mood_board_groups').update(next).eq('id', id).select('*').single();
    fail(error, 'Could not save the frame');
    return data as MoodBoardGroup;
  }

  /** Take a frame away; its cards stay where they are (the foreign key clears their frame). */
  async function removeBoardGroup(id: string): Promise<void> {
    const { data, error } = await db.from('mood_board_groups').delete().eq('id', id).select('id');
    fail(error, 'Could not remove the frame');
    if (!data?.length) throw new Error('Only someone who may edit this board can remove its frames.');
  }

  /**
   * "Branch from here": a new board seeded with a thing and what it is linked to, remembering the board it came from (when
   * there is one) and the thing. A branch of a board keeps that board's access, so a private board's branch stays private.
   */
  async function branchBoard(
    projectId: string, userId: string,
    opts: { origin: { id: string; label: string }; parent: Pick<Board, 'id' | 'access'> | null; seed: readonly SeedCard[] },
  ): Promise<{ board: Board; cards: Card[] }> {
    const { data, error } = await db.from('mood_boards').insert({
      project_id: projectId, name: branchName(opts.origin.label), template: 'free', created_by: userId,
      access: opts.parent?.access ?? 'open', parent_board_id: opts.parent?.id ?? null, origin_entity_id: opts.origin.id,
    }).select('*').single();
    fail(error, 'Could not start the branch');
    const board = data as Board;
    if (!opts.seed.length) return { board, cards: [] };
    const { data: cards, error: cardError } = await db.from('mood_board_items')
      .insert(opts.seed.map((c) => ({ ...c, board_id: board.id, project_id: projectId, created_by: userId }))).select('*');
    if (cardError) {
      // A half-made branch is worse than none: take the board away again (its cards go with it).
      await db.from('mood_boards').delete().eq('id', board.id);
      throw new Error(cardError.message);
    }
    return { board, cards: cards ?? [] };
  }

  /** "Fold back in": the branch's new cards go onto the parent board, then the branch is marked folded (it stays, to look back at). */
  async function foldBranch(branch: Pick<Board, 'id'>, parent: Pick<Board, 'id' | 'project_id'>, userId: string, plan: readonly FoldCard[]): Promise<{ board: Board; cards: Card[] }> {
    let cards: Card[] = [];
    if (plan.length) {
      const { data, error } = await db.from('mood_board_items')
        .insert(plan.map((c) => ({ ...c, board_id: parent.id, project_id: parent.project_id, created_by: userId }))).select('*');
      fail(error, 'Could not fold the branch in');
      cards = data ?? [];
    }
    const { data, error } = await db.from('mood_boards').update({ folded_at: new Date().toISOString() }).eq('id', branch.id).select('*').single();
    fail(error, 'The cards are on the board, but the branch could not be marked folded');
    return { board: data as Board, cards };
  }

  /** Open a folded branch again (its cards on the parent stay). */
  async function reopenBranch(branchId: string): Promise<Board> {
    const { data, error } = await db.from('mood_boards').update({ folded_at: null }).eq('id', branchId).select('*').single();
    fail(error, 'Could not reopen the branch');
    return data as Board;
  }
  /** The board a branch from this thing should fold back into (one that holds it as a card and that this person can see), or null. */
  async function parentBoardOf(projectId: string, node: string): Promise<Board | null> {
    const { data: cards, error } = await db.from('mood_board_items').select('board_id, media_id, entity_id').eq('project_id', projectId).or(`entity_id.eq.${node},media_id.eq.${node}`);
    fail(error, 'Could not look for the board');
    const ids = [...new Set((cards ?? []).map((c) => c.board_id))];
    if (!ids.length) return null;
    const { data: boards, error: e2 } = await db.from('mood_boards').select('*').in('id', ids);
    fail(e2, 'Could not look for the board');
    return parentBoardFor(node, cards ?? [], boards ?? []);
  }

  return { parentBoardOf, listBoardGroups, addBoardThings, addBoardPeople, placeOnBoard, moveCards, setCardGroup, noteToIdea, addBoardGroup, updateBoardGroup, removeBoardGroup, branchBoard, foldBranch, reopenBranch };
}

/** The app's own. */
export const canvasApi = createCanvasApi(supabase);
export const { parentBoardOf, listBoardGroups, addBoardThings, addBoardPeople, placeOnBoard, moveCards, setCardGroup, noteToIdea, addBoardGroup, updateBoardGroup, removeBoardGroup, branchBoard, foldBranch, reopenBranch } = canvasApi;

export function useMoodBoardGroups(projectId: string | null) {
  return useLiveRows<MoodBoardGroup>({
    scope: projectId, table: 'mood_board_groups', filter: `project_id=eq.${projectId}`,
    load: () => canvasApi.listBoardGroups(projectId!), keyOf: (g) => String(g.id),
    sort: (a, b) => a.created_at.localeCompare(b.created_at),
  });
}
