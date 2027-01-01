import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';
import { chooseProject } from './support/project';

// The script's own history (BACKLOG 4.12): a saved autosave is listed from the palette and Restore puts its text back.
const NOW = 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n';
const EARLIER = 'INT. KITCHEN - DAY\n\nMAYA\nAn earlier draft.\n';

test.describe('Script history (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let me: QaUser;
  let projectId = '';
  let scriptId = '';

  test.beforeAll(async ({ stack }) => {
    me = await stack.createUser({ label: 'history' });
    projectId = (await stack.createProject(me, { title: `History ${stack.tag}` })).id;
    scriptId = (await stack.insert('scripts', { title: 'Kitchen', content: NOW, project_id: projectId, created_by: me.id, last_edited_by: me.id })).id;
    await stack.insert('script_versions', { script_id: scriptId, created_by: me.id, kind: 'autosave', label: '', content: EARLIER });
  });

  test('an earlier autosave is listed and restores the script', async ({ page, stack }) => {
    test.setTimeout(120_000);
    await stack.signIn(page, me);
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?view=write&script=${scriptId}`);
    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(script).toHaveValue(NOW, { timeout: 30_000 });

    await script.click();
    await page.keyboard.press('Control+k');
    const box = page.getByPlaceholder('Search your work, people, jobs, pages…');
    await expect(box).toBeVisible();
    await box.fill('Script history');
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: /History/ });
    await expect(dialog.getByText(/Autosave: INT\. KITCHEN - DAY/)).toBeVisible({ timeout: 15_000 });

    await dialog.getByRole('button', { name: 'Restore' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Restore' }).click();
    await expect(script).toHaveValue(EARLIER, { timeout: 15_000 });
  });
});
