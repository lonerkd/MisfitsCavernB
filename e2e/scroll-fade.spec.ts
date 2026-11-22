import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// A row that scrolls sideways on a phone says so with a soft fade on the side that still has something past it: the project page's phase
// chips (DEV / PRE / PROD / POST / OUT) get the same fade the Studio tab bar has. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Sideways-scrolling rows fade at the edge (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the phase chips fade on the right at the start, on the left at the end', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'fade' });
    const project = await stack.createProject(sam, { title: `Fade ${stack.tag}`, status: 'production' });
    await stack.admin.from('projects').update({ project_type: 'Feature' }).eq('id', project.id);
    await signInAs(page, sam);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/projects/${project.id}`);
    const rail = page.getByRole('list', { name: 'Phases' });
    await expect(rail).toBeVisible({ timeout: 40_000 });
    // The row is wider than the phone: it starts at the left edge, so only the right side has more.
    await expect(rail).toHaveAttribute('data-more-right', 'true');
    await expect(rail).not.toHaveAttribute('data-more-left', /.*/);

    await rail.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
    await expect(rail).toHaveAttribute('data-more-left', 'true');
    await expect(rail).not.toHaveAttribute('data-more-right', /.*/);

    // A desk is wide enough for all the chips: no fade at all.
    await page.setViewportSize({ width: 1400, height: 900 });
    await expect(rail).not.toHaveAttribute('data-more-right', /.*/);
    await expect(rail).not.toHaveAttribute('data-more-left', /.*/);
  });

  test('a phone held sideways does not pan the page, and the pill stays at the foot', async ({ browser, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'fadeland' });
    // 852 x 393 with touch: a phone held sideways (wider than the 760 px narrow-window rule, but still a phone).
    const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    try {
      await signInAs(page, sam);
      await page.goto('/call');
      const pill = page.locator('[data-mobile-tabbar]');
      await expect(pill).toBeVisible({ timeout: 40_000 });
      // Nothing makes the page wider than the screen, and it cannot be panned sideways even if something tried.
      await page.evaluate(() => { const w = document.createElement('div'); w.style.cssText = 'width:2000px;height:10px'; w.id = 'wide-probe'; document.body.appendChild(w); });
      await page.evaluate(() => window.scrollTo(300, 0));
      expect(await page.evaluate(() => window.scrollX)).toBe(0);
      const box = await pill.boundingBox();
      expect(box!.y).toBeGreaterThan(393 / 2); // at the foot of the screen, not the top
    } finally { await ctx.close(); }
  });
});
