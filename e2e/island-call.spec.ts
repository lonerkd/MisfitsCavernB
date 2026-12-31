import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chromium, type Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The island holds a voice call. The call belongs to the suite, not to the Lounge page: join a room, leave the
// Lounge for another page, and the call is still there with Mute and Leave under your thumb. Real browser, real
// local stack, a fake microphone (Chromium's own, so no hardware). Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const SHOTS = process.env.ISLAND_SHOTS; // a folder: screenshots of the island while it holds the call

test.describe('The island holds a voice call (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId = '';
  let projectId = '';
  const email = `call.${TAG}@journey.test`;
  const room = `Writers ${TAG}`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    userId = (await stack.createUser({ email, password: PASSWORD, username: `call${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Call ${TAG}`, creator_id: userId, status: 'production' }).select('id').single()).data!.id;
    const { error } = await admin.from('channels').insert({ project_id: projectId, name: room, type: 'voice', created_by: userId });
    if (error) throw new Error(`voice channel: ${error.message}`);
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
  });

  const island = (page: Page) => page.getByRole('navigation', { name: 'Suite' });
  const shot = async (page: Page, name: string) => {
    if (!SHOTS) return;
    await page.mouse.move(10, 10); // off the island, so what is shown is the island at rest
    await page.waitForTimeout(900); // let it finish moving
    await page.screenshot({ path: `${SHOTS}/${name}.png`, clip: { x: 500, y: 790, width: 600, height: 110 }, scale: 'device' });
  };
  /**
   * Navigate the way a person does, through the island's own links: a client-side move, never a page reload (a
   * reload would end any call). The deck slides open, so a click can land while it is still moving; a person
   * clicks again, and so does this: the whole step (open it if it is shut, click the app) retries until the page moves.
   */
  const goTo = async (page: Page, app: string, path: RegExp) => {
    await expect(async () => {
      // Already there (a slow page can land after the wait below gave up): do not press the link again. On the page it
      // names, a second press only pins the island open, and a pinned island shows its deck instead of resting.
      if (path.test(page.url())) return;
      const link = island(page).getByRole('link', { name: app, exact: true });
      if (!(await link.isVisible())) // With the pointer still over the island (it was just used to mute) the deck is already out on hover and the button says "Keep".
        await island(page).getByRole('button', { name: /^(Open|Keep) the island/ }).click();
      await link.click({ timeout: 5000 });
      await page.waitForURL(path, { timeout: 4000 });
    }).toPass({ timeout: 40_000 });
    // A page slower than that wait gets a second press, which lands after arrival and pins the island open. A pinned
    // island has no "Open the island" handle, so put it back at rest before the next step.
    const pinned = island(page).getByRole('button', { name: 'Close the island' });
    if (await pinned.isVisible()) await pinned.click();
    await expect(pinned).toHaveCount(0);
    await page.mouse.move(10, 10);
  };

  test('join in the Lounge, work elsewhere with the call held on the island, mute and leave from it', async () => {
    test.setTimeout(200_000);
    // Chromium's fake microphone, granted without a prompt.
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, permissions: ['microphone'] });
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email: email, password: PASSWORD });

      // The Lounge has no project picker (the island switches projects): choose it the way the app remembers it.
      await test.step('open the room', async () => {
        await page.goto('/lounge');
        await page.evaluate((id) => localStorage.setItem('mc_active_project', id), projectId);
        await page.goto('/lounge');
        await page.getByRole('button', { name: new RegExp(`^${room}`) }).first().click();
        await expect(island(page).getByText(/In voice/)).toHaveCount(0); // nothing running, nothing held
      });
      await test.step('join the call', async () => {
        await page.getByRole('button', { name: 'Join voice', exact: true }).click();
        await expect(island(page).getByText(`In voice · ${room}`)).toBeVisible({ timeout: 30_000 });
        await expect(island(page).getByText('1 person')).toBeVisible();
      });
      // Leave the Lounge entirely: the page that started the call is gone, the call is not.
      await test.step('leave the Lounge, call held', async () => {
        await goTo(page, 'Home', /\/$/);
        await expect(island(page).getByText(`In voice · ${room}`)).toBeVisible({ timeout: 30_000 });
      });
      await test.step('mute, unmute, speaking', async () => {
        await shot(page, 'call-live');
        await island(page).getByRole('button', { name: 'Mute', exact: true }).click();
        await expect(island(page).getByText(/muted/)).toBeVisible({ timeout: 30_000 });
        await shot(page, 'call-muted');
        await island(page).getByRole('button', { name: 'Unmute', exact: true }).click();
        await expect(island(page).getByText(/muted/)).toHaveCount(0, { timeout: 20_000 });
        // Chromium's fake microphone beeps, so the call hears the person talking: the island says so.
        await expect(island(page).getByText(/you.re speaking/)).toBeVisible({ timeout: 20_000 });
        await shot(page, 'call-speaking');
      });
      await test.step('open the deck', async () => {
        // Open the island: the deck comes out, and the call is still on it, with its controls (it must not look dropped).
        // With the pointer still over the island (it was just used to mute) the deck is already out on hover and the button says "Keep".
        await island(page).getByRole('button', { name: /^(Open|Keep) the island/ }).click();
        await expect(island(page).getByText(`In voice · ${room}`)).toBeVisible();
        await expect(island(page).getByRole('button', { name: 'Mute', exact: true })).toBeVisible();
        await expect(island(page).getByRole('button', { name: 'Leave', exact: true })).toBeVisible();
        if (SHOTS) { await page.mouse.move(10, 10); await page.waitForTimeout(1200); } // pointer away, deck finished opening
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/call-deck.png`, clip: { x: 350, y: 640, width: 900, height: 260 } });
        await island(page).getByRole('button', { name: /^Close the island/ }).click();
        await page.mouse.move(10, 10);
      });
      await test.step('back to the room', async () => {
        // The island offers the way back to the room (anywhere but the Lounge), and it lands on that room.
        await island(page).getByRole('button', { name: 'Room', exact: true }).click();
        await page.waitForURL(/\/lounge\?channel=/);
        await expect(page.getByRole('button', { name: 'Leave voice', exact: true })).toBeVisible({ timeout: 15_000 });
        await expect(island(page).getByRole('button', { name: 'Room', exact: true })).toHaveCount(0); // already there
      });
      await test.step('leave from the island', async () => {
        // Leave from the island itself, from another page.
        await goTo(page, 'Home', /\/$/);
        await island(page).getByRole('button', { name: 'Leave', exact: true }).click();
        await expect(island(page).getByText(/In voice/)).toHaveCount(0);
      });
    } finally { await ctx.close(); await browser.close(); }
  });
});
