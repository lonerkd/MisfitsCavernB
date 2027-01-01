import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.41: held sideways, a Studio tool shows on the first screen. The section strip, the breadcrumb, the tool tabs and a
// repeated section heading used to fill all 393px (found 2026-12-25). Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();

test.describe('A Studio tool on a phone held sideways (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let email = ''; let projectId = '';

  test.beforeAll(async ({ stack }) => {
    const tag = Date.now().toString(36);
    email = `phland.${tag}@journey.test`;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `phland${tag}` })).id;
    projectId = (await stack.insert('projects', { title: 'Sideways', creator_id: userId, settings: { unlockAllTools: true } })).id as string;
  });

  test('the tool\'s own heading starts on the first screen, above the pill', async ({ browser }) => {
    test.setTimeout(150_000);
    const ctx = await browser.newContext({ viewport: { width: 852, height: 393 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email, password: PASSWORD });
      // The page's own heading is the tool's title (`progress.ts` labels: money -> "Money", claims -> "Insurance claims").
      for (const [view, title] of [['money', 'Money'], ['claims', 'Insurance claims']]) {
        await page.goto(`/studio?project=${projectId}&tab=production&view=${view}`);
        // The one-time intro line is read once; the tool is what is measured.
        const got = page.getByRole('button', { name: /Got it/ });
        // The page's one header names the tool; a tool header with the same name keeps it for screen readers only.
        const heading = page.getByRole('heading', { name: title }).first();
        await expect(heading).toBeVisible({ timeout: 40_000 });
        if (await got.count()) await got.first().click();
        await expect.poll(async () => (await heading.boundingBox())!.y, { message: `${title} starts on the first screen` }).toBeLessThan(290);
        await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1);
      }
    } finally { await ctx.close(); }
  });
});
