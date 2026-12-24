import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Library § Pitch: one header per level, and the deck presents from the keyboard, on a phone and on the light Paper theme (3.75).
const PASSWORD = randomUUID();

test.describe('Pitch deck (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let email: string;
  let projectId: string;

  test.beforeAll(async ({ stack }) => {
    email = `deck.${Date.now()}@journey.test`;
    const user = await stack.createUser({ email, password: PASSWORD, username: `deck${Date.now().toString(36)}` });
    const { data, error } = await stack.admin.from('projects')
      .insert({ title: 'Night Shift', description: 'A nurse finds a door.', creator_id: user.id, project_type: 'Short Film' })
      .select('id').single();
    if (error) throw error;
    projectId = data!.id as string;
  });

  test('the deck sits under the section header and presents', async ({ page }) => {
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}&tab=library&section=pitch`);
    await expect(page.getByRole('heading', { level: 2, name: 'Pitch', exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 3, name: 'Pitch deck' })).toBeVisible({ timeout: 20_000 });
    await page.screenshot({ path: 'test-results/pitch-deck.png', fullPage: true });

    await page.getByRole('button', { name: 'Present' }).click();
    const dialog = page.getByRole('dialog', { name: 'Pitch deck presentation' });
    await expect(dialog.getByRole('status')).toHaveText('1 / 4');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(dialog.getByRole('status')).toHaveText('3 / 4');
    await expect(dialog.getByRole('button', { name: 'Exit presentation' })).toBeInViewport();
    await page.screenshot({ path: 'test-results/pitch-deck-present.png' });
    // Paging to the end with the Next button keeps the keyboard inside the dialog.
    await dialog.getByRole('button', { name: 'Next slide' }).focus();
    for (let i = 0; i < 2; i++) await page.keyboard.press('Enter');
    await expect(dialog.getByRole('status')).toHaveText('4 / 4');
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Present' })).toBeFocused();

    await page.setViewportSize({ width: 393, height: 852 });
    await page.getByRole('button', { name: 'Present' }).click();
    await expect(dialog.getByRole('button', { name: 'Next slide' })).toBeInViewport();
    await page.screenshot({ path: 'test-results/pitch-deck-phone.png' });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(() => localStorage.setItem('mc_theme', JSON.stringify({ id: 'paper' })));
    await page.reload();
    await page.getByRole('button', { name: 'Present' }).click();
    await expect(dialog.getByRole('button', { name: 'Exit presentation' })).toBeInViewport();
    await page.screenshot({ path: 'test-results/pitch-deck-paper.png' });
  });
});
