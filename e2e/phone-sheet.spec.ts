import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The phone's island and the editor's tool strip: New Project lives in the page header on the phone too (owner,
// 2026-12-11: the island switches, workflows control — it no longer carries the verb), the opened island fits the
// screen, and the strip's More button stays on screen with the keyboard up. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

async function fakeKeyboard(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __kb: number }).__kb = 0;
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => ({ get height() { return window.innerHeight - (window as unknown as { __kb: number }).__kb; }, offsetTop: 0, addEventListener() {}, removeEventListener() {} }) });
    (window as unknown as { __setKb: (n: number) => void }).__setKb = (n) => { (window as unknown as { __kb: number }).__kb = n; window.dispatchEvent(new Event('resize')); };
  });
}

test.describe('The island and the editor strip on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const me = { id: '', email: `sheet.${TAG}@journey.test` };
  let projectId = '', scriptId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    me.id = (await stack.createUser({ email: me.email, password: PASSWORD, username: `sheet${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Sheet ${TAG}`, creator_id: me.id }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Kitchen', content: 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n', project_id: projectId, created_by: me.id, last_edited_by: me.id }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('created_by', me.id);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('New Project is in the page header on the phone; the island does not carry it', async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto('/projects');
    const dock = page.locator('[data-taskbar] .mc-taskbar');
    await expect(dock).toBeVisible({ timeout: 30_000 });

    // The page header carries New Project on the phone; the island does not duplicate it.
    const action = page.getByRole('button', { name: /^New Project$/ });
    await expect(action).toBeVisible();
    await dock.getByRole('button', { name: /^Open the island/ }).tap();
    await expect(dock.getByRole('button', { name: '+ New Project' })).toHaveCount(0);
    await expect.poll(async () => { const b = (await dock.boundingBox())!; return b.x >= 0 && b.y >= 0 && b.x + b.width <= 390 && b.y + b.height <= 844; }).toBe(true);
    await action.tap();
    await expect(page.getByRole('heading', { name: 'Start a project' })).toBeVisible();
    await ctx.close();
  });

  test('the editor strip keeps More on screen with the keyboard up', async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    await fakeKeyboard(page);
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto(`/editor?view=write&script=${scriptId}`);
    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(script).toHaveValue(/KITCHEN/, { timeout: 30_000 });
    await script.click();
    await page.evaluate(() => (window as unknown as { __setKb: (n: number) => void }).__setKb(336));
    const strip = page.getByRole('toolbar', { name: 'Writing tools' });
    await expect(strip).toBeVisible();
    const more = strip.getByRole('button', { name: 'More' });
    await expect(more).toBeVisible();
    await expect(more).toBeInViewport({ ratio: 1 });
    await ctx.close();
  });
});
