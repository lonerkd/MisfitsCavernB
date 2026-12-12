import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chromium } from '@playwright/test';

// Wishlist 4.1: a voice memo keeps recording when Capture closes, the island holds it ("Recording", a clock, Stop), and
// Stop on the island opens Capture and puts the memo in the project. A phone, Chromium's fake microphone, the local stack.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('The island holds a recording (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('record, close Capture, stop from the island, the memo lands in the project', async ({ stack }) => {
    test.setTimeout(150_000);
    const email = `rec.${TAG}@journey.test`;
    const user = await stack.createUser({ email, password: PASSWORD, username: `rec${TAG}` });
    const project = await stack.createProject(user, { title: `Memo ${TAG}`, status: 'production' });

    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['microphone'] });
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email, password: PASSWORD });
      await page.goto('/community');
      await page.evaluate((id) => localStorage.setItem('mc_active_project', id), project.id);
      await page.goto('/community');
      const island = page.getByRole('navigation', { name: 'Suite' });
      await expect(island).toBeVisible({ timeout: 30_000 });

      await island.getByRole('button', { name: 'Capture' }).tap();
      const sheet = page.getByRole('dialog', { name: 'Capture' });
      await sheet.getByRole('button', { name: 'Voice memo' }).tap();
      const dictate = sheet.getByRole('switch', { name: 'Write it down as I talk' });
      if (await dictate.count() && (await dictate.getAttribute('aria-checked')) === 'true') await dictate.click();
      await sheet.getByRole('button', { name: 'Start recording' }).tap();
      await expect(sheet.getByRole('button', { name: 'Stop and keep' })).toBeVisible();

      // Close Capture: the recording carries on, held on the island.
      await sheet.getByRole('button', { name: 'Close' }).tap();
      await expect(sheet).toHaveCount(0);
      const held = island.getByRole('status').filter({ hasText: /^Recording/ });
      await expect(held).toBeVisible({ timeout: 10_000 });
      // The clock moves while nothing on the page is open.
      const first = await held.textContent();
      await expect.poll(() => held.textContent(), { timeout: 5000 }).not.toBe(first);
      await expect(held).toHaveText(/Recording\s*\d+:\d\d/);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/island-recording.png` });

      // Stop from the island: Capture opens and the memo goes into the project.
      await island.getByRole('button', { name: 'Stop', exact: true }).tap();
      await expect(page.getByText(/The voice memo is in/)).toBeVisible({ timeout: 30_000 });
      await expect(held).toHaveCount(0);
      await expect.poll(async () => (await stack.admin.from('media').select('title').eq('project_id', project.id)).data?.map((r) => r.title).join(','), { timeout: 30_000 }).toMatch(/Voice memo/);
    } finally { await ctx.close(); await browser.close(); }
  });
});
