import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// The Studio's side rail closes, resizes and shrinks to icons, and remembers it on this device. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Studio side rail (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('closes, shrinks to icons with the keyboard, and keeps the choice after a reload', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'rail' });
    const project = await stack.createProject(sam, { title: `Rail ${stack.tag}`, status: 'pre-production' });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/studio?project=${project.id}&tab=production&view=cast`);
    await expect(page.getByRole('tab', { name: 'Prep' }).first()).toBeVisible({ timeout: 60_000 });
    const railWidth = async () => (await page.locator('aside').filter({ has: page.getByRole('tab', { name: 'Prep' }) }).first().boundingBox())?.width ?? 0;
    expect(await railWidth()).toBeGreaterThan(190);

    // Keyboard: Home shrinks to icons, End restores the full rail.
    const handle = page.getByRole('separator', { name: 'Resize the sidebar' });
    await handle.focus();
    await page.keyboard.press('Home');
    await expect.poll(railWidth).toBeLessThan(80);
    await expect(page.getByRole('tab', { name: 'Prep' }).first()).toBeVisible();
    await page.keyboard.press('End');
    await expect.poll(railWidth).toBeGreaterThan(190);

    // Close it; the choice survives a reload, and the arrow opens it again.
    await page.getByRole('button', { name: 'Close the sidebar' }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Open the sidebar' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('tab', { name: 'Prep' }).first()).toBeHidden();
    await page.getByRole('button', { name: 'Open the sidebar' }).click();
    await expect(page.getByRole('tab', { name: 'Prep' }).first()).toBeVisible();
  });
});
