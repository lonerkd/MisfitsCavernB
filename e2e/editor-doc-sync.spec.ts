import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// BACKLOG 4.13: each script in the editor's script list says where its words are. A script edited without a connection
// reads as offline, never synced, until the server holds the words. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Sync state per script (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  test.use({ viewport: { width: 1600, height: 900 } });

  let admin: SupabaseClient;
  const email = `docsync.${TAG}@journey.test`;
  let projectId = '';
  const ids: Record<string, string> = {};

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `docsync${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Doc sync ${TAG}`, creator_id: userId }).select('id').single()).data!.id;
    for (const title of ['Kitchen', 'Pier']) {
      ids[title] = (await admin.from('scripts').insert({ title, content: `INT. ${title.toUpperCase()} - DAY\n\nQuiet.\n`, project_id: projectId, created_by: userId, last_edited_by: userId }).select('id').single()).data!.id;
    }
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('offline words read as offline, then synced once the server holds them', async ({ page, context }) => {
    test.setTimeout(180_000);
    await signInAs(page, { email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?view=write&script=${ids.Kitchen}`);
    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(script).toHaveValue(/Quiet/, { timeout: 30_000 });
    const menu = page.getByRole('button', { name: /^Script: Kitchen/ });
    const row = (title: string) => page.getByRole('menuitem', { name: new RegExp(`^${title}`) });

    await menu.click();
    await expect(row('Kitchen')).toContainText('Synced');
    await expect(row('Pier')).toContainText('Synced');
    await page.keyboard.press('Escape');

    await context.setOffline(true);
    await script.fill('INT. KITCHEN - DAY\n\nQuiet. Then a knock.\n');
    await menu.click();
    await expect(row('Kitchen')).toContainText('Offline, saved on this device', { timeout: 30_000 });
    await page.keyboard.press('Escape');

    // The phone's sheet says the same, and each row holds its three lines without running into the next.
    await page.setViewportSize({ width: 393, height: 852 });
    await page.getByRole('button', { name: /Project.*Script|Script.*Project|Switch project/i }).first().click();
    const offline = page.getByRole('button', { name: /Kitchen.*Offline, saved on this device/s });
    await expect(offline).toBeVisible({ timeout: 15_000 });
    const spill = await offline.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(spill).toBeLessThanOrEqual(1);
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1600, height: 900 });

    await context.setOffline(false);
    await expect.poll(async () => (await admin.from('scripts').select('content').eq('id', ids.Kitchen).single()).data?.content, { timeout: 60_000 }).toContain('a knock');
    await menu.click();
    await expect(row('Kitchen')).toContainText('Synced', { timeout: 30_000 });
  });

  test('a script the server has not accepted yet is still listed, then synced', async ({ page }) => {
    test.setTimeout(180_000);
    await signInAs(page, { email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?view=write&script=${ids.Pier}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(/Quiet/, { timeout: 30_000 });
    // Online, but every new row is refused: the script exists only on this device.
    await page.route('**/rest/v1/scripts*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
    await page.getByRole('button', { name: /^Script: Pier/ }).click();
    await page.getByRole('menuitem', { name: 'New script' }).click();
    const menu = page.getByRole('button', { name: /^Script: Untitled/ });
    await expect(menu).toBeVisible({ timeout: 30_000 });
    await menu.click();
    const row = page.getByRole('menuitem', { name: /^Untitled/ });
    await expect(row).toContainText(/Not synced, save failed|Waiting to sync/, { timeout: 30_000 });
    await page.keyboard.press('Escape');

    await page.unroute('**/rest/v1/scripts*');
    await expect.poll(async () => (await admin.from('scripts').select('id').eq('project_id', projectId)).data?.length, { timeout: 120_000 }).toBe(3);
    await menu.click();
    await expect(row).toContainText('Synced', { timeout: 30_000 });
  });
});
