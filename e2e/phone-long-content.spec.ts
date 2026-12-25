import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.41: long real content stays on a phone screen. A long project title on Home and a scene's colour swatches both ran
// off a 393px screen (found 2026-12-25). An iPhone 15 Pro, upright. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TITLE = 'The Extraordinarily Long Misadventures of Bartholomew Featherstonehaugh';

test.describe('Long content on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let email = ''; let projectId = '';

  test.beforeAll(async ({ stack }) => {
    const tag = Date.now().toString(36);
    email = `phlong.${tag}@journey.test`;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `phlong${tag}` })).id;
    projectId = (await stack.insert('projects', { title: TITLE, creator_id: userId })).id as string;
    await stack.insert('scripts', { title: 'Long', content: 'INT. THE ABANDONED MUNICIPAL WATERWORKS PUMPING STATION - NIGHT\n\nMAYA\nQuiet.\n', project_id: projectId, created_by: userId, last_edited_by: userId });
  });

  test('the Open button and the scene colours end inside the screen', async ({ browser }) => {
    test.setTimeout(150_000);
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    const rightEdge = async (target: ReturnType<typeof page.locator>) => { const b = (await target.boundingBox())!; return b.x + b.width; };
    try {
      await signInAs(page, { email, password: PASSWORD });
      await page.goto('/today');
      const open = page.getByRole('link', { name: `Open ${TITLE}` });
      await expect(open).toBeVisible({ timeout: 40_000 });
      expect(await rightEdge(open)).toBeLessThanOrEqual(393);

      await page.goto(`/studio?project=${projectId}&tab=story&section=scenes`);
      const colours = page.getByRole('group', { name: 'Scene colour' }).first().getByRole('button');
      await expect(colours.first()).toBeVisible({ timeout: 40_000 });
      for (const c of await colours.all()) expect(await rightEdge(c)).toBeLessThanOrEqual(393);
    } finally { await ctx.close(); }
  });
});
