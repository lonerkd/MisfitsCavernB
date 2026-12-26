import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.89: the project page on a phone, with a long title and settings saved without `modules` (the page crashed on
// those, found 2026-12-25). Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TITLE = 'The Extraordinarily Long Misadventures of Bartholomew Featherstonehaugh and the Municipal Waterworks';

test.describe('The project page on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let email = ''; let projectId = '';

  test.beforeAll(async ({ stack }) => {
    const tag = Date.now().toString(36);
    email = `phproj.${tag}@journey.test`;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `phproj${tag}` })).id;
    projectId = (await stack.insert('projects', { title: TITLE, creator_id: userId, settings: { unlockAllTools: true } })).id as string;
  });

  test('opens, fits, and says areas in words', async ({ browser }) => {
    test.setTimeout(150_000);
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email, password: PASSWORD });
      await page.goto(`/projects/${projectId}`);
      const title = page.getByRole('heading', { level: 1, name: TITLE });
      await expect(title).toBeVisible({ timeout: 40_000 });
      expect((await title.boundingBox())!.height).toBeLessThan(230);
      await expect(page.getByText(/· not started/i).first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText(/reading 'scriptos'/)).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    } finally { await ctx.close(); }
  });
});
