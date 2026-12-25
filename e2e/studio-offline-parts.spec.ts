import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.13: a part of the Studio first opened with no signal (its code was never fetched) says so where it would be,
// the page stays up, and it loads when the signal is back. Opt-in: E2E_LOCAL_STACK=1 (production build: real chunks).
test.describe('Studio parts first opened offline (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('On set and Library say they could not load, and load on reconnect', async ({ page, context, stack }) => {
    test.setTimeout(180_000);
    const sam = await stack.createUser({ label: 'offparts' });
    const project = await stack.createProject(sam, { title: `Parts ${stack.tag}`, status: 'production' });
    await stack.insert('scripts', { title: 'Pier', content: 'INT. DOCK OFFICE - NIGHT\n\nMaya counts the tickets.\n', project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto('/studio?tab=production&view=locations');
    await chooseProject(page, project.id);
    await expect(page.getByPlaceholder(/A location the script doesn/)).toBeVisible({ timeout: 40_000 });
    await page.waitForLoadState('networkidle');

    const crashed = page.getByText(/studio error|loading chunk/i);
    const note = page.getByRole('status').filter({ hasText: 'could not load' });
    const tabs = page.getByRole('navigation', { name: 'Studio sections' });

    await context.setOffline(true);
    await tabs.getByRole('tab', { name: 'Shoot' }).click();
    await expect(note).toBeVisible({ timeout: 15_000 });
    await expect(crashed).toHaveCount(0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/offline-onset.png` });
    await tabs.getByRole('tab', { name: 'Library' }).click();
    await expect(note).toBeVisible({ timeout: 15_000 });
    await expect(crashed).toHaveCount(0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/offline-library.png` });

    await context.setOffline(false);
    await expect(note).toHaveCount(0, { timeout: 30_000 });
    await expect(crashed).toHaveCount(0);
  });
});
