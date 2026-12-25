import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.89, first batch: the skip link stays off screen under a tall notch until it is focused, and a very long project
// name keeps the breadcrumb on one line. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Shell flaws (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('skip link and breadcrumb at 390 and 1440', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'shell' });
    const title = 'A lighthouse keeper who never came ashore '.repeat(3).slice(0, 120);
    const project = await stack.createProject(sam, { title, status: 'pre-production' });
    await signInAs(page, sam);
    const skip = page.getByRole('link', { name: 'Skip to content' });
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`/studio/release/share?project=${project.id}`);
      const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
      await expect(crumbs).toContainText('Share links', { timeout: 30_000 });
      // A notched phone's inset, which Chromium cannot report itself.
      await page.addStyleTag({ content: ':root { --mc-safe-top: 59px !important; }' });
      await expect.poll(async () => { const b = await skip.boundingBox(); return b!.y + b!.height; }).toBeLessThanOrEqual(0);
      const middles = await crumbs.locator('li').evaluateAll((lis) => lis.map((li) => { const r = (li.firstElementChild ?? li).getBoundingClientRect(); return Math.round(r.y + r.height / 2); }));
      expect(Math.max(...middles) - Math.min(...middles)).toBeLessThanOrEqual(1);
      // The fixed words are never the ones cut.
      for (const word of ['Release', 'Share links']) expect(await crumbs.getByText(word, { exact: true }).evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      await page.screenshot({ path: `${process.env.SHOTS ?? 'test-results'}/shell-${width}.png` });
    }
    await page.goto(`/studio/release/share?project=${project.id}`);
    await page.locator('body').press('Tab');
    await expect(skip).toBeFocused();
    await expect.poll(async () => (await skip.boundingBox())!.y).toBeGreaterThanOrEqual(0);
  });
});
