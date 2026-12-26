import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 4.13: a page first opened with no signal says so plainly (the service worker's offline notice), not a browser
// error; a page opened before still opens from its kept copy. Opt-in: E2E_LOCAL_STACK=1 (production build: the worker only
// registers there). Screenshots go where SHOTS points (unset: none).
test.describe('A page first opened offline (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a route never opened says so; one opened before still opens', async ({ page, context, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'offfirst' });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    // The worker controls the page only once it has claimed it.
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30_000 }).toBe(true);

    await context.setOffline(true);
    await page.goto('/privacy').catch(() => undefined);
    await expect(page.getByText("You're offline")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("This page hasn't been opened on this device yet")).toBeVisible();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/offline-first-open.png` });

    await page.goto('/settings').catch(() => undefined);
    await expect(page.getByText("You're offline")).toHaveCount(0);
    await expect(page.locator('main, [role="main"]').first()).toBeVisible({ timeout: 15_000 });
    await context.setOffline(false);
  });
});
