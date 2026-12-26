import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, adminClient, anonClient, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';
import { createStudioApi } from '@/lib/studio/api';
import { createCanvasApi } from '@/lib/studio/canvas-api';
import { branchSeed, foldPlan } from '@/lib/studio/canvas';

// The canvas and tangents (migration 20261219081500, BACKLOG 3.80 D). Sam owns the project, Jordan is confirmed crew (a
// contributor, flipped to a viewer where a test needs one), Riley is outside. A card holds a thing of the project or a
// person; a line is a link; frames group cards; a board branches from a thing and folds back in.
let cast: Cast;
let projectId: string;
let otherProjectId: string;
let boardId: string;
let trackId: string;
let guestId: string;
let otherThingId: string;
const admin = adminClient();

const item = async (client: Cast['sam']['client'], pid: string, kind: string, label: string) => {
  const { data, error } = await client.from('project_items').insert({ project_id: pid, kind, label }).select('id').single();
  expect(error).toBeNull();
  return data!.id as string;
};
const setCrewRole = async (role: 'contributor' | 'viewer') => {
  const { error } = await admin.from('project_crew').update({ role }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
  expect(error).toBeNull();
};

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Canvas'));
  ({ projectId: otherProjectId } = await createCrewedProject(cast, 'Another project'));
  trackId = await item(cast.sam.client, projectId, 'track', 'Night drive');
  guestId = await item(cast.sam.client, projectId, 'guest', 'The harbour master');
  otherThingId = await item(cast.sam.client, otherProjectId, 'track', 'Not this project');
  boardId = (await createStudioApi(cast.sam.client).createMoodBoard(projectId, cast.sam.id, 'Canvas', 'free')).board.id;
});
afterAll(async () => { await destroyCast(cast); });

const board = () => ({ id: boardId, project_id: projectId });

describe('things and people on the board', () => {
  it('Sam places a thing and a person; Jordan sees them; Riley sees nothing', async () => {
    const sam = createCanvasApi(cast.sam.client);
    const [thing] = await sam.addBoardThings(board(), cast.sam.id, [trackId], []);
    expect(thing.entity_id).toBe(trackId);
    const [person] = await sam.addBoardPeople(board(), cast.sam.id, [cast.jordan.id], [thing]);
    expect(person.person_id).toBe(cast.jordan.id);

    const seen = await createStudioApi(cast.jordan.client).listMoodBoardItems(projectId);
    expect(seen.map((c) => c.id).sort()).toEqual([thing.id, person.id].sort());
    expect(await createStudioApi(cast.riley.client).listMoodBoardItems(projectId)).toEqual([]);
    await expect(createCanvasApi(cast.riley.client).addBoardThings(board(), cast.riley.id, [guestId], [])).rejects.toThrow();
  });

  it('a thing sits on a board once, and a card holds exactly one thing of its own project', async () => {
    const sam = createCanvasApi(cast.sam.client);
    await expect(sam.addBoardThings(board(), cast.sam.id, [trackId], [])).rejects.toThrow(/already on this board/);
    await expect(sam.addBoardThings(board(), cast.sam.id, [otherThingId], [])).rejects.toThrow();
    const both = await cast.sam.client.from('mood_board_items').insert({ board_id: boardId, project_id: projectId, note: 'and', entity_id: guestId });
    expect(both.error).not.toBeNull();
    const none = await cast.sam.client.from('mood_board_items').insert({ board_id: boardId, project_id: projectId });
    expect(none.error).not.toBeNull();
  });

  it('crew add to an open board, not to a view-only one', async () => {
    const jordan = createCanvasApi(cast.jordan.client);
    const [guest] = await jordan.addBoardThings(board(), cast.jordan.id, [guestId], []);
    expect(guest.entity_id).toBe(guestId);
    await createStudioApi(cast.sam.client).setBoardAccess(boardId, 'view');
    await setCrewRole('viewer');
    await expect(createCanvasApi(cast.jordan.client).addBoardPeople(board(), cast.jordan.id, [cast.sam.id], [])).rejects.toThrow();
    await setCrewRole('contributor');
    await createStudioApi(cast.sam.client).setBoardAccess(boardId, 'open');
  });
});

describe('lines are links of the project', () => {
  it('Jordan links two things; Riley can neither draw nor see the line', async () => {
    const made = await cast.jordan.client.from('links').insert({ project_id: projectId, from_entity: trackId, to_entity: guestId }).select('id').single();
    expect(made.error).toBeNull();
    const riley = await cast.riley.client.from('links').insert({ project_id: projectId, from_entity: guestId, to_entity: trackId });
    expect(riley.error).not.toBeNull();
    const seen = await cast.riley.client.from('links').select('id').eq('project_id', projectId);
    expect(seen.data ?? []).toEqual([]);
  });
});

describe('frames', () => {
  it('a frame holds cards for the crew; an outsider sees none; a viewer cannot move one; taking it away leaves its cards', async () => {
    const items = await createStudioApi(cast.sam.client).listMoodBoardItems(projectId);
    const track = items.find((c) => c.entity_id === trackId)!;
    const { group, cards } = await createCanvasApi(cast.sam.client).addBoardGroup(board(), cast.sam.id, 'Act one', { x: 2, y: 2, w: 40, h: 40 }, [track.id]);
    expect(cards[0].group_id).toBe(group.id);

    expect((await createCanvasApi(cast.jordan.client).listBoardGroups(projectId)).map((g) => g.id)).toContain(group.id);
    expect(await createCanvasApi(cast.riley.client).listBoardGroups(projectId)).toEqual([]);
    await expect(createCanvasApi(cast.riley.client).addBoardGroup(board(), cast.riley.id, 'Mine', { x: 0, y: 0, w: 10, h: 10 }, [])).rejects.toThrow();

    await createStudioApi(cast.sam.client).setBoardAccess(boardId, 'view');
    await setCrewRole('viewer');
    await expect(createCanvasApi(cast.jordan.client).updateBoardGroup(group.id, { x: 30 })).rejects.toThrow();
    await setCrewRole('contributor');
    await createStudioApi(cast.sam.client).setBoardAccess(boardId, 'open');

    // A card cannot join a frame of another board.
    const other = (await createStudioApi(cast.sam.client).createMoodBoard(projectId, cast.sam.id, 'Elsewhere', 'free')).board.id;
    const otherGroup = await createCanvasApi(cast.sam.client).addBoardGroup({ id: other, project_id: projectId }, cast.sam.id, 'Theirs', { x: 0, y: 0, w: 20, h: 20 }, []);
    await expect(createCanvasApi(cast.sam.client).setCardGroup(track.id, otherGroup.group.id)).rejects.toThrow();

    await createCanvasApi(cast.jordan.client).removeBoardGroup(group.id);
    const after = (await createStudioApi(cast.sam.client).listMoodBoardItems(projectId)).find((c) => c.id === track.id);
    expect(after?.group_id).toBeNull();
  });
});

describe('branching and folding back in', () => {
  it('Jordan branches from a thing, Sam folds it back in; Riley can do neither; a branch stays in its project', async () => {
    const { data: links } = await cast.jordan.client.from('links').select('id, from_entity, to_entity, kind').eq('project_id', projectId);
    const { data: entities } = await cast.jordan.client.from('entities').select('id, kind, label').eq('project_id', projectId);
    const seed = branchSeed(trackId, links ?? [], entities ?? []);
    expect(seed.map((c) => c.entity_id)).toEqual([trackId, guestId]);

    const parent = (await createStudioApi(cast.jordan.client).listMoodBoards(projectId)).find((b) => b.id === boardId)!;
    const branch = await createCanvasApi(cast.jordan.client).branchBoard(projectId, cast.jordan.id, { origin: { id: trackId, label: 'Night drive' }, parent, seed });
    expect(branch.board.parent_board_id).toBe(boardId);
    expect(branch.board.origin_entity_id).toBe(trackId);
    expect(branch.cards).toHaveLength(2);

    // Something new on the branch, then fold it in.
    const note = await createStudioApi(cast.jordan.client).addBoardNote(branch.board, cast.jordan.id, 'What if it rains?', branch.cards);
    const parentCards = (await createStudioApi(cast.sam.client).listMoodBoardItems(projectId)).filter((c) => c.board_id === boardId);
    const plan = foldPlan([...branch.cards, note], parentCards);
    expect(plan.map((c) => c.note)).toEqual(['What if it rains?']);
    const folded = await createCanvasApi(cast.sam.client).foldBranch(branch.board, parent, cast.sam.id, plan);
    expect(folded.board.folded_at).not.toBeNull();
    expect(folded.cards[0].board_id).toBe(boardId);

    await expect(createCanvasApi(cast.riley.client).branchBoard(projectId, cast.riley.id, { origin: { id: trackId, label: 'x' }, parent, seed: [] })).rejects.toThrow();
    // A branch's parent and origin belong to its own project.
    const cross = await cast.sam.client.from('mood_boards').insert({ project_id: otherProjectId, name: 'Cross', created_by: cast.sam.id, parent_board_id: boardId });
    expect(cross.error).not.toBeNull();
    const crossOrigin = await cast.sam.client.from('mood_boards').insert({ project_id: projectId, name: 'Cross', created_by: cast.sam.id, origin_entity_id: otherThingId });
    expect(crossOrigin.error).not.toBeNull();
  });
});

describe('the share link', () => {
  it('shows a thing card\'s kind and label and the frames, and names no person', async () => {
    const sam = createStudioApi(cast.sam.client);
    await createCanvasApi(cast.sam.client).addBoardGroup(board(), cast.sam.id, 'Shared frame', { x: 50, y: 50, w: 30, h: 30 }, []);
    const share = await sam.shareBoard(board(), cast.sam.id);
    const shared = await createStudioApi(anonClient()).getSharedBoard(share.token);
    expect(shared).not.toBeNull();
    const things = shared!.items.filter((i) => i.entity).map((i) => i.entity);
    expect(things).toEqual(expect.arrayContaining([{ kind: 'track', label: 'Night drive' }, { kind: 'guest', label: 'The harbour master' }]));
    expect(JSON.stringify(shared)).not.toContain(cast.jordan.id);
    expect(shared!.groups?.map((g) => g.label)).toContain('Shared frame');
    await sam.closeBoardShare(boardId);
  });
});

describe('a note card becomes a thing', () => {
  it('Sam turns a note into an idea that can take a line; Riley cannot; a card with no note refuses', async () => {
    const { data: card, error } = await cast.sam.client.from('mood_board_items').insert({ board_id: boardId, project_id: projectId, note: 'A boat that never leaves\nthe harbour', x: 10, y: 10, w: 20, z: 90 }).select('*').single();
    expect(error).toBeNull();
    await expect(createCanvasApi(cast.riley.client).noteToIdea(projectId, card!)).rejects.toThrow();
    const made = await createCanvasApi(cast.sam.client).noteToIdea(projectId, card!);
    expect(made.note).toBeNull();
    expect(made.entity_id).toBeTruthy();
    const { data: idea } = await cast.sam.client.from('project_items').select('kind, label, fields').eq('id', made.entity_id!).single();
    expect(idea).toMatchObject({ kind: 'idea', label: 'A boat that never leaves' });
    // It is a thing now: a line can join it to another thing of the project.
    const { error: linkError } = await cast.jordan.client.from('links').insert({ project_id: projectId, from_entity: made.entity_id!, to_entity: trackId, kind: 'about' });
    expect(linkError).toBeNull();
    await expect(createCanvasApi(cast.sam.client).noteToIdea(projectId, { id: made.id, note: null })).rejects.toThrow(/no note/);
  });
});
