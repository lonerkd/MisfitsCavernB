import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, adminClient, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';
import { createStudioApi } from '@/lib/studio/api';

// Per-person board grants. Sam owns the project, Jordan is crew (flipped to a viewer: a viewer never shapes the project),
// Riley is outside. A view or private board is edited only by people who shape the project, unless a grant names the person.
let cast: Cast;
let projectId: string;
let boardId: string;
let itemId: string;
const admin = adminClient();

const setCrewRole = async (role: 'contributor' | 'viewer') => {
  const { error } = await admin.from('project_crew').update({ role }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
  expect(error).toBeNull();
};
const grant = (client: Cast['sam']['client'], user: string) => client.from('mood_board_editors').insert({ project_id: projectId, board_id: boardId, user_id: user });

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Board grants'));
  await setCrewRole('viewer');
  const sam = createStudioApi(cast.sam.client);
  boardId = (await sam.createMoodBoard(projectId, cast.sam.id, 'Look', 'free')).board.id;
  itemId = (await sam.addBoardNote({ id: boardId, project_id: projectId }, cast.sam.id, 'A card', [])).id;
  await sam.setBoardAccess(boardId, 'view');
});
afterAll(async () => { await destroyCast(cast); });

describe('board grants', () => {
  it('a viewer cannot edit a view board until the owner names them', async () => {
    const jordan = createStudioApi(cast.jordan.client);
    await expect(jordan.addBoardNote({ id: boardId, project_id: projectId }, cast.jordan.id, 'no', [])).rejects.toThrow();
    expect((await grant(cast.sam.client, cast.jordan.id)).error).toBeNull();
    await expect(jordan.addBoardNote({ id: boardId, project_id: projectId }, cast.jordan.id, 'Now I can', [])).resolves.toBeTruthy();
    await expect(jordan.updateBoardItem(itemId, { x: 30, y: 30 })).resolves.toBeTruthy();
    await expect(jordan.addBoardPin({ id: itemId, project_id: projectId }, cast.jordan.id, { x: 10, y: 10 }, 'look here')).resolves.toBeTruthy();
  });

  it('a grant does not let the person delete the board or change who it is for beyond keeping it where it is', async () => {
    const jordan = createStudioApi(cast.jordan.client);
    await expect(jordan.deleteMoodBoard(boardId)).rejects.toThrow();
    const sam = createStudioApi(cast.sam.client);
    expect((await sam.listMoodBoards(projectId)).find((b) => b.id === boardId)?.access).toBe('view');
  });

  it('a grant is only for the people on the crew', async () => {
    const { error } = await grant(cast.sam.client, cast.riley.id);
    expect(error).not.toBeNull();
  });

  it('only people who shape the project grant or take a grant back; a viewer and an outsider cannot', async () => {
    expect((await grant(cast.jordan.client, cast.jordan.id)).error).not.toBeNull();
    expect((await grant(cast.riley.client, cast.riley.id)).error).not.toBeNull();
    // Jordan cannot revoke their own grant either: the delete touches nothing.
    await cast.jordan.client.from('mood_board_editors').delete().eq('board_id', boardId).eq('user_id', cast.jordan.id);
    const { data } = await admin.from('mood_board_editors').select('user_id').eq('board_id', boardId);
    expect(data?.map((r) => r.user_id)).toEqual([cast.jordan.id]);
  });

  it('a person sees only their own grant; an outsider sees none; the owner sees all', async () => {
    const mine = await cast.jordan.client.from('mood_board_editors').select('user_id').eq('project_id', projectId);
    expect(mine.data?.map((r) => r.user_id)).toEqual([cast.jordan.id]);
    const theirs = await cast.riley.client.from('mood_board_editors').select('user_id').eq('project_id', projectId);
    expect(theirs.data ?? []).toEqual([]);
    const all = await cast.sam.client.from('mood_board_editors').select('user_id').eq('project_id', projectId);
    expect(all.data?.length).toBe(1);
  });

  it('a private board is seen by a granted viewer and by nobody else outside the leads', async () => {
    const sam = createStudioApi(cast.sam.client);
    await sam.setBoardAccess(boardId, 'private');
    expect((await createStudioApi(cast.jordan.client).listMoodBoards(projectId)).map((b) => b.id)).toContain(boardId);
    expect(await createStudioApi(cast.riley.client).listMoodBoards(projectId)).toEqual([]);
    await cast.sam.client.from('mood_board_editors').delete().eq('board_id', boardId).eq('user_id', cast.jordan.id);
    expect((await createStudioApi(cast.jordan.client).listMoodBoards(projectId)).map((b) => b.id)).not.toContain(boardId);
  });

  it('taking the grant back ends the edit', async () => {
    const sam = createStudioApi(cast.sam.client);
    await sam.setBoardAccess(boardId, 'view');
    await grant(cast.sam.client, cast.jordan.id);
    await cast.sam.client.from('mood_board_editors').delete().eq('board_id', boardId).eq('user_id', cast.jordan.id);
    await expect(createStudioApi(cast.jordan.client).updateBoardItem(itemId, { x: 50, y: 50 })).rejects.toThrow();
  });

  it('a grant follows its board when the board goes', async () => {
    const sam = createStudioApi(cast.sam.client);
    const other = (await sam.createMoodBoard(projectId, cast.sam.id, 'Gone', 'free')).board.id;
    await cast.sam.client.from('mood_board_editors').insert({ project_id: projectId, board_id: other, user_id: cast.jordan.id });
    await sam.deleteMoodBoard(other);
    const { data } = await admin.from('mood_board_editors').select('board_id').eq('board_id', other);
    expect(data ?? []).toEqual([]);
  });

  it('a granted editor cannot change who sees the board, where it lives or who made it', async () => {
    const sam = createStudioApi(cast.sam.client);
    await sam.setBoardAccess(boardId, 'view');
    await grant(cast.sam.client, cast.jordan.id);
    const jordan = cast.jordan.client;
    const attempts: Partial<{ access: string; created_by: string; project_id: string }>[] = [{ access: 'open' }, { access: 'private' }, { created_by: cast.jordan.id }, { project_id: '00000000-0000-0000-0000-000000000000' }];
    for (const patch of attempts) {
      await jordan.from('mood_boards').update(patch).eq('id', boardId);
      const { data } = await admin.from('mood_boards').select('access, created_by, project_id').eq('id', boardId).single();
      expect(data).toEqual({ access: 'view', created_by: cast.sam.id, project_id: projectId });
    }
    // Their own work on the board still goes through: a rename.
    await jordan.from('mood_boards').update({ name: 'Renamed' }).eq('id', boardId);
    expect((await admin.from('mood_boards').select('name').eq('id', boardId).single()).data?.name).toBe('Renamed');
    // The owner still changes access.
    await sam.setBoardAccess(boardId, 'private');
    expect((await admin.from('mood_boards').select('access').eq('id', boardId).single()).data?.access).toBe('private');
    await sam.setBoardAccess(boardId, 'view');
    await cast.sam.client.from('mood_board_editors').delete().eq('board_id', boardId).eq('user_id', cast.jordan.id);
  });
});
