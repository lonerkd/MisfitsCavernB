import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// Split screen on a phone (owner, Dec 13 2026: "still not usable on mobile
// in any capacity"). The phone form is one pane at a time at full width and
// full height — both panes stay mounted, so linked switching and each
// pane's state survive — switched, swapped and closed from a frosted thumb
// bar that sits in flow under the pane, never over it. The entry is a real
// touch target too: the project page's "Two panes" and the island deck's
// split button both stand on a phone. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const SCRIPT = 'INT. CAVE - NIGHT\n\nSam lights the lantern.\n\nSAM\nWho’s there?\n\nEXT. RIDGE - DAWN\n\nWind over the ridge.\n';

const PORTRAIT = { width: 393, height: 852 };
const LANDSCAPE = { width: 852, height: 393 };

async function phonePage(browser: import('@playwright/test').Browser, viewport = PORTRAIT) {
  const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  return { ctx, page: await ctx.newPage() };
}

/** The visible pane's box: full width, and most of the height — not a squeeze. */
async function expectFullPane(page: Page, side: 'a' | 'b', viewport = PORTRAIT) {
  const pane = page.locator(`[data-pane-side="${side}"]`);
  await expect(pane).toBeVisible();
  const box = await pane.boundingBox();
  expect(box, 'the showing pane has a box').not.toBeNull();
  expect(box!.width).toBeGreaterThan(viewport.width - 2);
  expect(box!.height).toBeGreaterThan(viewport.height * 0.55);
  const other = page.locator(`[data-pane-side="${side === 'a' ? 'b' : 'a'}"]`);
  await expect(other).toBeHidden();
  // Both frames stay mounted: hiding is layout, not teardown, so the hidden
  // pane's state (and the linked relay into it) survives the switch.
  await expect(page.locator('iframe')).toHaveCount(2);
  return box!;
}

test.describe('Split screen on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let email: string;
  let projectId: string;
  let scriptId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    email = `spph.${Date.now()}@journey.test`;
    const data = await stack.createUser({ email, password: PASSWORD, username: `spph${Date.now().toString(36)}` });
    projectId = (await admin.from('projects').insert({ title: 'Phone Panes', creator_id: data.id, status: 'pre-production' }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Phone Panes', content: SCRIPT, project_id: projectId, created_by: data.id, last_edited_by: data.id }).select('id').single()).data!.id;
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('entry is discoverable by touch: Two panes on the project page opens the phone form', async ({ browser }) => {
    const { ctx, page } = await phonePage(browser);
    try {
      await signInAs(page, { email, password: PASSWORD });
      await page.goto(`/projects/${projectId}`);
      const entry = page.getByRole('link', { name: 'Two panes' });
      await expect(entry).toBeVisible({ timeout: 20_000 });
      await entry.tap();
      await page.waitForURL(/\/split\?/);
      await expect(page.locator('[data-split-phone]')).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Split panes' })).toBeVisible();
      await expectFullPane(page, 'a');
    } finally { await ctx.close(); }
  });

  test('one full-width pane at a time; the thumb bar switches, swaps and closes', async ({ browser }) => {
    const { ctx, page } = await phonePage(browser);
    try {
      await signInAs(page, { email, password: PASSWORD });
      await page.goto('/studio?tab=scenes');
      await chooseProject(page, projectId);
      await expect.poll(async () => (await admin.from('scenes').select('id').eq('project_id', projectId).is('removed_at', null)).data?.length, { timeout: 20_000 }).toBe(2);

      const a = encodeURIComponent(`/editor?view=write&script=${scriptId}`);
      const b = encodeURIComponent('/studio?tab=scenes');
      await page.goto(`/split?a=${a}&b=${b}&link=1`);

      // First pane: the script, full width. No divider to drag, no squeeze.
      const first = page.frameLocator('iframe[title^="First pane"]');
      await expect(first.getByRole('textbox', { name: 'Script', exact: true })).toHaveCount(1, { timeout: 20_000 });
      await expectFullPane(page, 'a');
      await expect(page.getByRole('separator', { name: 'Resize the panes' })).toHaveCount(0);

      // The island sits in flow above the thumb bar, overlapping neither the
      // pane nor the switcher.
      const island = page.getByRole('navigation', { name: 'Split island' });
      const bar = page.getByRole('navigation', { name: 'Split panes' });
      const paneBox = await page.locator('[data-pane-side="a"]').boundingBox();
      const islandBox = await island.boundingBox();
      const barBox = await bar.boundingBox();
      expect(islandBox!.y).toBeGreaterThanOrEqual(paneBox!.y + paneBox!.height - 1);
      expect(barBox!.y).toBeGreaterThanOrEqual(islandBox!.y + islandBox!.height - 1);
      expect(barBox!.y + barBox!.height).toBeLessThanOrEqual(PORTRAIT.height + 1);
      // Thumb targets: every switcher control is at least 44 px tall.
      expect(await bar.getByRole('button').count()).toBeGreaterThan(0);
      for (const btn of await bar.getByRole('button').all()) {
        expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }

      // Linked attention still relays into the hidden pane: caret to scene 2,
      // then switch — the Studio is already on scene 2.
      await first.getByRole('textbox', { name: 'Script', exact: true }).evaluate((el) => {
        const ta = el as HTMLTextAreaElement;
        const at = ta.value.indexOf('Wind over');
        ta.focus();
        ta.setSelectionRange(at, at);
        ta.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      });
      await bar.getByRole('button', { name: /Show second pane/ }).tap();
      await expectFullPane(page, 'b');
      const second = page.frameLocator('iframe[title^="Second pane"]');
      await expect(second.getByRole('article', { name: /^Scene 2:/ })).toHaveAttribute('aria-current', 'location', { timeout: 10_000 });

      // Swap: the surface being read stays on screen, on the other side.
      await bar.getByRole('button', { name: 'Swap the panes' }).tap();
      await expectFullPane(page, 'a');
      await expect(page.frameLocator('iframe[title^="First pane"]').getByRole('article', { name: /^Scene 2:/ })).toBeVisible({ timeout: 20_000 });
      await expect.poll(() => new URL(page.url()).searchParams.get('a')).toContain('/studio');

      // Close returns to the single page being read — no split chrome left.
      await bar.getByRole('button', { name: 'Close split screen' }).tap();
      await page.waitForURL(/\/studio/);
      await expect(page.getByRole('navigation', { name: 'Split panes' })).toHaveCount(0);
    } finally { await ctx.close(); }
  });

  test('landscape keeps the phone form: full width, switcher reachable', async ({ browser }) => {
    const { ctx, page } = await phonePage(browser, LANDSCAPE);
    try {
      await signInAs(page, { email, password: PASSWORD });
      const a = encodeURIComponent(`/editor?view=write&script=${scriptId}`);
      const b = encodeURIComponent('/studio?tab=scenes');
      await page.goto(`/split?a=${a}&b=${b}&link=1`);
      await expect(page.locator('[data-split-phone]')).toBeVisible({ timeout: 20_000 });
      await expectFullPane(page, 'a', LANDSCAPE);
      const bar = page.getByRole('navigation', { name: 'Split panes' });
      await bar.getByRole('button', { name: /Show second pane/ }).tap();
      await expectFullPane(page, 'b', LANDSCAPE);
      const barBox = await bar.boundingBox();
      expect(barBox!.y + barBox!.height).toBeLessThanOrEqual(LANDSCAPE.height + 1);
    } finally { await ctx.close(); }
  });
});
