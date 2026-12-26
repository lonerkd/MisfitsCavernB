import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.13: a Studio view opened before opens again with no signal (from the service worker's kept page), and the page
// is the Studio, not the "never opened" notice. Opt-in: E2E_LOCAL_STACK=1 (production build: the worker only registers there).
test.describe('A Studio view reopened offline (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Locations, opened once, reloads with no signal', async ({ page, context, stack }) => {
    test.setTimeout(150_000);
    const sam = await stack.createUser({ label: 'studiooff' });
    const project = await stack.createProject(sam, { title: `Studio offline ${stack.tag}`, status: 'production' });
    await stack.insert('scripts', { title: 'Pier', content: 'INT. DOCK OFFICE - NIGHT\n\nMaya counts the tickets.\n', project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto('/studio?tab=production&view=locations');
    await chooseProject(page, project.id);
    await expect(page.getByPlaceholder(/A location the script doesn/)).toBeVisible({ timeout: 40_000 });
    await page.waitForLoadState('networkidle');
    // The page is kept once the worker controls it; reload once online so this very URL is in its cache.
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30_000 }).toBe(true);
    await page.reload();
    await page.waitForLoadState('networkidle');

    await context.setOffline(true);
    await page.reload().catch(() => undefined);
    await expect(page.getByText("You're offline")).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Studio sections' })).toBeVisible({ timeout: 30_000 });
    // The Studio says it is showing the copy saved on this device, not an empty page.
    await expect(page.getByText(/No connection: this is the copy saved on this device/)).toBeVisible({ timeout: 30_000 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/studio-offline-reload.png` });
    await context.setOffline(false);
  });
});
