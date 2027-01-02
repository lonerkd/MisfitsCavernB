import { chromium } from '@playwright/test';
import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';
import { chooseProject } from './support/project';

// Per-person board grants, end to end: on a view-only board the owner lets a viewer edit it, and the viewer then gets
// the editing buttons. Real browser, local stack, no mocks. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Share a board with one person (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let owner: QaUser;
  let viewer: QaUser;
  let projectId = '';
  let boardId = '';

  test.beforeAll(async ({ stack }) => {
    owner = await stack.createUser({ label: 'gown' });
    viewer = await stack.createUser({ label: 'gview' });
    projectId = (await stack.createProject(owner, { title: `Grants ${stack.tag}`, status: 'pre-production' })).id;
    expect((await stack.admin.from('project_crew').insert({ project_id: projectId, user_id: viewer.id, role: 'viewer', status: 'confirmed' })).error).toBeNull();
    boardId = ((await stack.insert('mood_boards', { project_id: projectId, name: 'Look', template: 'free', created_by: owner.id, access: 'view' })) as { id: string }).id;
  });

  test('the owner lets a viewer edit, and the viewer gets the editing buttons', async ({ stack }) => {
    test.setTimeout(150_000);
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    try {
      const viewerPage = await (await browser.newContext({ viewport: { width: Number(process.env.BOARD_VW ?? 1280), height: 900 } })).newPage();
      await stack.signIn(viewerPage, viewer);
      await viewerPage.goto('/studio?tab=library&section=boards');
      await chooseProject(viewerPage, projectId);
      await viewerPage.goto(`/studio?tab=library&section=boards&board=${boardId}`);
      await expect(viewerPage.getByText(/only people who shape the project/i)).toBeVisible({ timeout: 20_000 });
      await expect(viewerPage.getByRole('button', { name: 'Add note' })).toHaveCount(0);

      const ownerPage = await (await browser.newContext({ viewport: { width: Number(process.env.BOARD_VW ?? 1280), height: 900 } })).newPage();
      await stack.signIn(ownerPage, owner);
      await ownerPage.goto('/studio?tab=library&section=boards');
      await chooseProject(ownerPage, projectId);
      await ownerPage.goto(`/studio?tab=library&section=boards&board=${boardId}`);
      await ownerPage.getByRole('button', { name: 'Let someone edit' }).click();
      const group = ownerPage.getByRole('group', { name: 'People who may edit this board' });
      await group.getByRole('switch', { name: viewer.username }).click();
      await expect.poll(async () => (await stack.admin.from('mood_board_editors').select('user_id').eq('board_id', boardId)).data?.length, { timeout: 15_000 }).toBe(1);
      await expect(ownerPage.getByRole('button', { name: 'Also edited by 1' })).toBeVisible();
      await ownerPage.screenshot({ path: `test-results/board-editors-owner-${process.env.BOARD_VW ?? 1280}.png` });

      await viewerPage.reload();
      await expect(viewerPage.getByRole('button', { name: 'Add note' })).toBeVisible({ timeout: 20_000 });
      await viewerPage.screenshot({ path: `test-results/board-editors-viewer-${process.env.BOARD_VW ?? 1280}.png` });
    } finally { await browser.close(); }
  });
});
