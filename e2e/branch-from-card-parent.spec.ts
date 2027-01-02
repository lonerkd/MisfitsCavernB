import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// "Branch from here" on an open card (3.80 D): when a board already holds the thing, the branch is that board's branch, so
// "Fold back in" has somewhere to go. Opt-in: E2E_LOCAL_STACK=1.
test.describe('A branch from an open card (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the board that holds the thing becomes the branch\'s parent', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const sam = await stack.createUser({ label: 'branchparent' });
    const project = await stack.createProject(sam, { title: `Branch ${stack.tag}`, status: 'pre-production' });
    await stack.insert('project_items', { project_id: project.id, kind: 'track', label: 'Night drive', created_by: sam.id });
    await expect.poll(async () => (await stack.admin.from('entities').select('id').eq('project_id', project.id).eq('label', 'Night drive')).data?.length, { timeout: 20_000 }).toBe(1);
    const thing = (await stack.admin.from('entities').select('id').eq('project_id', project.id).eq('label', 'Night drive').single()).data!.id as string;
    const board = (await stack.insert('mood_boards', { project_id: project.id, name: 'The look', template: 'free', created_by: sam.id })) as { id: string };
    await stack.insert('mood_board_items', { project_id: project.id, board_id: board.id, entity_id: thing, x: 30, y: 30, w: 20, z: 1, created_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1300, height: 1000 });
    await page.goto(`/studio?project=${project.id}&card=${thing}`);
    await page.getByRole('button', { name: 'Branch from here' }).click({ timeout: 40_000 });
    await expect.poll(async () => (await stack.admin.from('mood_boards').select('parent_board_id, origin_entity_id').eq('project_id', project.id).eq('origin_entity_id', thing)).data?.[0]?.parent_board_id, { timeout: 20_000 }).toBe(board.id);
  });
});
