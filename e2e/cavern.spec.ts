import { test, expect, stackEnabled, stackSkipReason, signInAs, type QaUser } from './support/stack';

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
});
