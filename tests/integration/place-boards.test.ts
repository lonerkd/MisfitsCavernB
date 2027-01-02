import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, adminClient, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';
import { createPlaceBoard, listPlaceBoards } from '@/lib/supabase/place-boards';

// A place's mood board (BACKLOG 4.11): tied to the place by id (mood_boards.origin_entity_id), so a rename keeps it, and the
// board's own access decides who sees it. Sam owns the project, Jordan is crew, Riley is outside.
let cast: Cast;
let projectId: string;
let placeId: string;
const admin = adminClient();

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Place boards'));
  const { data, error } = await cast.sam.client.from('project_locations').insert({ project_id: projectId, name: 'HARBOUR' }).select('id').single();
  expect(error).toBeNull();
  placeId = data!.id as string;
});
afterAll(async () => { await destroyCast(cast); });

describe('a place\'s mood board', () => {
  it('Sam starts one; it is a Location board with its note cards, tied to the place', async () => {
    const made = await createPlaceBoard(projectId, cast.sam.id, { id: placeId, name: 'HARBOUR' }, cast.sam.client);
    expect(made.name).toBe('HARBOUR board');
    const { data: cards } = await cast.sam.client.from('mood_board_items').select('note').eq('board_id', made.id);
    expect((cards ?? []).map((c) => c.note).sort()).toEqual(['Details to dress', 'Light & time of day', 'The place']);
    const { data: row } = await cast.sam.client.from('mood_boards').select('template, origin_entity_id').eq('id', made.id).single();
    expect(row).toEqual({ template: 'location', origin_entity_id: placeId });
  });

  it('survives renaming the place', async () => {
    const { error } = await cast.sam.client.from('project_locations').update({ name: 'HARBOR DOCKS' }).eq('id', placeId);
    expect(error).toBeNull();
    const boards = await listPlaceBoards(projectId, placeId, cast.sam.client);
    expect(boards).toHaveLength(1);
  });

  it('a viewer sees an open board, and not one set to private; Riley never sees it', async () => {
    // Jordan as a viewer: a board set to private is only for people who shape the project (contributors and up).
    const role = await admin.from('project_crew').update({ role: 'viewer' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
    expect(role.error).toBeNull();
    expect(await listPlaceBoards(projectId, placeId, cast.jordan.client)).toHaveLength(1);
    expect(await listPlaceBoards(projectId, placeId, cast.riley.client)).toEqual([]);
    const [only] = await listPlaceBoards(projectId, placeId, cast.sam.client);
    const { error } = await admin.from('mood_boards').update({ access: 'private' }).eq('id', only.id);
    expect(error).toBeNull();
    expect(await listPlaceBoards(projectId, placeId, cast.jordan.client)).toEqual([]);
    expect(await listPlaceBoards(projectId, placeId, cast.sam.client)).toHaveLength(1);
  });

  it('Riley cannot start a board for the place', async () => {
    await expect(createPlaceBoard(projectId, cast.riley.id, { id: placeId, name: 'HARBOR DOCKS' }, cast.riley.client)).rejects.toThrow();
  });
});
