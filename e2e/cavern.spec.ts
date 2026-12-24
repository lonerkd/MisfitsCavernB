import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs, type QaUser } from './support/stack';
import { chooseProject } from './support/project';

// /cavern, the cave as its own page (BACKLOG 3.43): it opens full screen, and leaving it goes back to Library § Sound, either
// closed or kept in the corner.

test.skip(!stackEnabled, stackSkipReason);

test.describe('the /cavern page', () => {
  let user: QaUser;

  test.beforeAll(async ({ stack }) => {
    user = await stack.createUser({ label: 'cavern' });
  });

  test('a signed-out visitor is sent to sign in', async ({ page }) => {
    await page.goto('/cavern');
    await expect(page).toHaveURL(/\/auth/);
    await expect(page.getByRole('dialog', { name: 'Cavern visualizer' })).toHaveCount(0);
  });

  test('opens full screen with its controls, and Close goes back to Sound', async ({ page }) => {
    await signInAs(page, user);
    await page.goto('/cavern');
    const cave = page.getByRole('dialog', { name: 'Cavern visualizer' });
    await expect(cave).toBeVisible({ timeout: 30_000 });
    await expect(cave.locator('canvas')).toBeVisible();
    await expect(cave.getByRole('button', { name: 'Play' })).toBeVisible();

    await cave.getByRole('button', { name: 'Close the visualizer' }).click();
    await expect(page).toHaveURL(/\/studio\?tab=library&section=sound/);
    await expect(cave).toHaveCount(0);
  });

  test('Escape keeps the cave in the corner while the person goes back to Sound', async ({ page }) => {
    await signInAs(page, user);
    await page.goto('/cavern');
    const cave = page.getByRole('dialog', { name: 'Cavern visualizer' });
    await expect(cave).toBeVisible({ timeout: 30_000 });

    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/studio\?tab=library&section=sound/);
    const corner = page.getByRole('region', { name: 'Cavern, in the corner' });
    await expect(corner).toBeVisible();
    await corner.getByRole('button', { name: 'Close the cavern' }).click();
    await expect(corner).toHaveCount(0);
  });

  test('a project with two scripts offers both, and the pick stays after a reload', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const password = randomUUID();
    const tag = Date.now().toString(36);
    const email = `cavern-pick.${tag}@journey.test`;
    const userId = (await stack.createUser({ email, password, username: `cavernpick${tag}` })).id;
    const { data: project, error } = await stack.admin.from('projects').insert({ title: `Cavern ${tag}`, creator_id: userId }).select('id').single();
    if (error) throw error;
    for (const title of ['First draft', 'Second draft']) {
      const made = await stack.admin.from('scripts').insert({ title, content: 'INT. CAVE - NIGHT\n', project_id: project.id, created_by: userId, last_edited_by: userId });
      if (made.error) throw made.error;
    }

    await signInAs(page, { email, password });
    await page.goto('/studio');
    await chooseProject(page, project.id);
    await page.goto('/cavern');
    const chooser = page.getByRole('combobox', { name: 'Journey script' });
    await expect(chooser.getByRole('option')).toHaveText(['Second draft', 'First draft'], { timeout: 30_000 });
    await chooser.selectOption({ label: 'First draft' });

    await page.reload();
    await expect(chooser.locator('option:checked')).toHaveText('First draft', { timeout: 30_000 });
  });
});
