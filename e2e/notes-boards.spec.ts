import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProjectNamed } from './support/project';

// BACKLOG 3.54: a Notes project's Library holds boards as well as files and links: make one, add a note card, reload, it is kept.
// Real data, no mocks. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Boards in a Notes project (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a Notes project makes a free board in its Library and keeps it after a reload', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'notesboards' });
    const title = `Notes boards ${stack.tag}`;
    const notes = await stack.createProject(sam, { title, status: 'concept' });
    await stack.admin.from('projects').update({ project_type: 'Notes' }).eq('id', notes.id);

    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto('/studio?tab=library&view=boards');
    await chooseProjectNamed(page, title);
    await page.goto('/studio?tab=library&view=boards');

    await page.getByLabel('New board name').fill('Ideas');
    await page.getByRole('button', { name: 'Create board' }).click();
    const board = page.getByRole('listbox', { name: 'Board: Ideas' });
    await expect(board).toBeVisible({ timeout: 30_000 });

    await page.getByRole('button', { name: 'Add note' }).click();
    await page.getByLabel('Note text').fill('A loose thought');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(board.getByText('A loose thought')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('listbox', { name: 'Board: Ideas' }).getByText('A loose thought')).toBeVisible({ timeout: 30_000 });
    expect((await stack.admin.from('mood_board_items').select('id').eq('project_id', notes.id).eq('note', 'A loose thought')).data).toHaveLength(1);
  });
});
