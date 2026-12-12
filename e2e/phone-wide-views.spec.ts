import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';

// BACKLOG 3.41: views whose rows need width are "turn your phone" views (components/phone/WideView.tsx). Held upright, the
// stripboard says once that it reads better sideways and remembers that it was read; held sideways it reaches the screen's
// edges (inside the safe areas) without the page scrolling sideways. An iPhone 15 Pro: 393x852 and 852x393.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const SCRIPT = 'INT. TUNNEL - NIGHT\n\nMAYA\nQuiet.\n\nEXT. RIDGE - DAWN\n\nJO\nMove.\n\nINT. VAN - DAY\n\nMAYA\nDrive.\n';

test.describe('Wide views on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let email = ''; let projectId = '';

  test.beforeAll(async ({ stack }) => {
    const tag = Date.now().toString(36);
    email = `phwide.${tag}@journey.test`;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `phwide${tag}` })).id;
    projectId = (await stack.insert('projects', { title: 'Phone wide', creator_id: userId, status: 'pre-production' })).id as string;
    await stack.insert('scripts', { title: 'Phone wide', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId });
  });

  const schedule = (page: Page) => page.goto(`/studio?project=${projectId}&tab=production&view=schedule`);
  const phone = (viewport: { width: number; height: number }) => ({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });

  test('upright: the stripboard says to turn the phone, once', async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext(phone({ width: 393, height: 852 }));
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email, password: PASSWORD });
      await schedule(page);
      const note = page.getByRole('note').filter({ hasText: 'Turn your phone sideways' });
      await expect(note).toBeVisible({ timeout: 40_000 });
      await expect(page.locator('[data-wide="upright"]').first()).toBeVisible();
      await note.getByRole('button', { name: 'Got it' }).click();
      await expect(note).toHaveCount(0);
      await page.reload();
      await expect(page.locator('[data-wide="upright"]').first()).toBeVisible({ timeout: 40_000 });
      await expect(page.getByRole('note').filter({ hasText: 'Turn your phone sideways' })).toHaveCount(0);
    } finally { await ctx.close(); }
  });

  test('sideways: the stripboard reaches the screen\'s edges and the page does not scroll sideways', async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext(phone({ width: 852, height: 393 }));
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email, password: PASSWORD });
      await schedule(page);
      const wide = page.locator('[data-wide="sideways"]').first();
      await expect(wide).toBeVisible({ timeout: 40_000 });
      await expect(page.getByRole('note').filter({ hasText: 'Turn your phone sideways' })).toHaveCount(0);
      await expect.poll(async () => page.evaluate(() => {
        const el = document.querySelector('[data-wide="sideways"]')!.getBoundingClientRect();
        const body = getComputedStyle(document.body);
        const vw = document.documentElement.clientWidth;
        return Math.round(Math.abs(el.left - (parseFloat(body.paddingLeft) || 0)) + Math.abs(vw - (parseFloat(body.paddingRight) || 0) - el.right));
      }), { message: 'the wide view spans the screen inside the safe areas', timeout: 10_000 }).toBeLessThanOrEqual(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    } finally { await ctx.close(); }
  });
});
