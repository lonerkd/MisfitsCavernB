import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 4.13: parts opened by a tap outside the Studio and editor behave offline — a lazy chunk says it
// could not load and tries again when the signal returns; a part whose data the page already loaded (the
// brief, opened from the project's own questions) opens with its fields usable and its edits queue on this
// device. Either way the page stays up. Opt-in: E2E_LOCAL_STACK=1 (production build: real chunks).
test.describe('Suite parts first opened offline (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  for (const [size, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]] as const) {
    test(`the project page's brief, ${size}`, async ({ page, context, stack }) => {
      test.setTimeout(180_000);
      const sam = await stack.createUser({ label: 'offbrief' });
      const project = await stack.createProject(sam, { title: `Brief ${stack.tag}`, status: 'pre-production' });
      await signInAs(page, sam);
      await page.setViewportSize(viewport);
      await page.goto(`/projects/${project.id}`);
      const toggle = page.getByRole('button', { name: /^Shaping this project/ });
      await expect(toggle).toBeVisible({ timeout: 40_000 });
      await page.waitForLoadState('networkidle');

      await context.setOffline(true);
      await toggle.click();
      // The brief's questions arrived with the project page, so the panel opens offline with its fields
      // usable; an edit queues on this device instead of failing (the island says so), and syncs on reconnect.
      const logline = page.getByRole('textbox', { name: 'Logline' });
      await expect(logline).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(/something went wrong|loading chunk/i)).toHaveCount(0);
      await logline.fill('A logline written offline.');
      // Attached, not visible: on the phone the island sits collapsed, so its activity title is in the DOM
      // but hidden until the island is opened.
      await expect(page.getByText(/change saved on this device/).first()).toBeAttached({ timeout: 20_000 });
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/brief-${size}.png` });
      await context.setOffline(false);
      await expect(page.getByText(/Will be sent when you reconnect/i)).toHaveCount(0, { timeout: 30_000 });
    });

    test(`the Lounge's new channel dialog, ${size}`, async ({ page, context, stack }) => {
      test.setTimeout(180_000);
      const sam = await stack.createUser({ label: 'offlounge' });
      const project = await stack.createProject(sam, { title: `Rooms ${stack.tag}`, status: 'pre-production' });
      await signInAs(page, sam);
      await page.setViewportSize(viewport);
      // The Lounge has no project picker: choose it the way the app remembers it, then open the Lounge.
      await page.goto('/lounge');
      await page.evaluate((id) => localStorage.setItem('mc_active_project', id), project.id);
      await page.goto('/lounge');
      const add = page.getByRole('button', { name: 'New channel', exact: true });
      await expect(add).toBeVisible({ timeout: 40_000 });
      await page.waitForLoadState('networkidle');

      await context.setOffline(true);
      await add.click();
      const blocked = page.getByRole('dialog', { name: 'Could not load' });
      await expect(blocked).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(/something went wrong|loading chunk/i)).toHaveCount(0);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/lounge-${size}.png` });
      await blocked.getByRole('button', { name: 'Close' }).click();
      await expect(blocked).toHaveCount(0);
      await context.setOffline(false);
      await add.click();
      await expect(page.getByRole('dialog', { name: 'New channel' })).toBeVisible({ timeout: 30_000 });
    });
  }
});
