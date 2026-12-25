import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// Spark intake: one press of Capture on a phone to a saved thought in a project, without ever touching the
// project picker. It goes to the project last worked in. Opt-in: E2E_LOCAL_STACK=1.
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const TAG = Date.now().toString(36);

test.describe('Capture intake on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let user: { id: string; email: string; password: string };
  let lastUsed: string;
  let newest: string;
  const saved = async (id: string) => (await admin.from('media').select('kind, title, external_url').eq('project_id', id).order('created_at')).data ?? [];
  const sheetOf = (page: Page) => page.getByRole('dialog', { name: 'Capture' });
  const shot = async (page: Page, name: string) => {
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png`, scale: 'device' });
  };

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    user = await stack.createUser({ label: 'intake' });
    lastUsed = (await admin.from('projects').insert({ title: `Last used ${TAG}`, creator_id: user.id }).select('id').single()).data!.id;
    // Updated later, so it heads the list: the sheet must not fall to it.
    newest = (await admin.from('projects').insert({ title: `Newest ${TAG}`, creator_id: user.id }).select('id').single()).data!.id;
  });

  const open = async (browser: import('@playwright/test').Browser) => {
    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    await signInAs(page, user);
    await page.evaluate((id) => localStorage.setItem('mc_active_project', id), lastUsed);
    return { ctx, page };
  };

  test('a note shared into a cold app goes to the last-used project', async ({ browser }) => {
    const { ctx, page } = await open(browser);
    // Hold the project list back, so the sheet is up before it lands, as on a slow phone.
    await page.route('**/rest/v1/projects?select=*&order=*', async (route) => { await new Promise((r) => setTimeout(r, 3_000)); await route.continue(); });
    await page.goto(`/community?text=${encodeURIComponent(`Fog horn ${TAG}`)}`);
    const sheet = sheetOf(page);
    await expect(sheet.getByLabel('Project to capture into')).toHaveValue(lastUsed, { timeout: 30_000 });
    await shot(page, 'cold-share');
    await sheet.getByRole('button', { name: 'Save note' }).click();
    await expect.poll(async () => (await saved(lastUsed)).map((m) => m.title), { timeout: 20_000 }).toContain(`Fog horn ${TAG}`);
    expect(await saved(newest)).toEqual([]);
    await ctx.close();
  });

  test('one press of Capture, a bare web address, saved', async ({ browser }) => {
    const { ctx, page } = await open(browser);
    await page.goto('/community');
    await page.getByRole('button', { name: /^Capture/ }).filter({ visible: true }).tap();
    const sheet = sheetOf(page);
    await sheet.getByRole('button', { name: 'Link' }).click();
    await sheet.getByLabel('Web address').fill('example.com/lighthouse');
    await sheet.getByRole('button', { name: 'Add link' }).click();
    await expect.poll(async () => (await saved(lastUsed)).map((m) => m.external_url), { timeout: 20_000 }).toContain('https://example.com/lighthouse');
    await ctx.close();
  });

  test('a photo from the phone’s files is saved too', async ({ browser }) => {
    const { ctx, page } = await open(browser);
    await page.goto('/community');
    await page.getByRole('button', { name: /^Capture/ }).filter({ visible: true }).tap();
    const sheet = sheetOf(page);
    const chooser = page.waitForEvent('filechooser');
    await sheet.getByRole('button', { name: 'From files' }).click();
    await (await chooser).setFiles({ name: 'slate.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
    await expect.poll(async () => (await saved(lastUsed)).map((m) => m.kind), { timeout: 20_000 }).toContain('image');
    await ctx.close();
  });

  test('with no project yet, the sheet offers to start one', async ({ browser, stack }) => {
    const fresh = await stack.createUser({ label: 'blank' });
    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    await signInAs(page, fresh);
    await page.goto('/community?capture=1');
    const sheet = sheetOf(page);
    await expect(sheet.getByText(/Start a project first/)).toBeVisible({ timeout: 30_000 });
    await shot(page, 'no-project');
    await sheet.getByRole('link', { name: 'Start a project' }).click();
    await page.waitForURL('**/projects**');
    await expect(page.getByRole('heading', { name: 'Start a project' })).toBeVisible();
    await ctx.close();
  });
});
