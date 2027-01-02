import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// Sharing a script by link, against a local stack: the writer turns the link
// on in the editor, a signed-out reader opens it (server-rendered, with its
// title in the page head), a new link closes the old one, and turning it off
// closes the new one. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();

test.describe('Script share links (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId: string;
  let email: string;
  let scriptId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    email = `share.${Date.now()}@journey.test`;
    const data = await stack.createUser({ email, password: PASSWORD, username: `sh${Date.now().toString(36)}` });
    userId = data.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Moonlit Ridge', content: 'EXT. RUNDLE - NIGHT\n\nSAM\nRead every word.\n', created_by: userId, last_edited_by: userId }).select('id').single()).data!.id;
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('id', scriptId);
  });

  test('on, read signed out, new link closes the old, off closes it', async ({ page, browser }) => {
    await signInAs(page, { email: email, password: PASSWORD });

    await page.goto(`/editor?view=write&script=${scriptId}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveCount(1, { timeout: 20_000 });

    const share = page.getByRole('button', { name: 'Share' });
    await share.click();
    const dialog = page.getByRole('dialog', { name: 'Share this script' });
    const toggle = dialog.getByRole('switch');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    const link = await dialog.getByLabel('Share link').inputValue();
    expect(link).toMatch(/\/s\/[0-9a-f]{32}$/);

    // A reader with no account.
    const reader = await browser.newContext();
    const r = await reader.newPage();
    await r.goto(new URL(link).pathname);
    await expect(r).toHaveTitle('Moonlit Ridge — The Cavern');
    await expect(r.locator('#main-content').getByText('Read every word.').locator('visible=true')).toBeVisible();

    // A new link closes the old one.
    await dialog.getByRole('button', { name: /New link/ }).click();
    await page.getByRole('button', { name: 'NEW LINK', exact: true }).click();
    await expect(dialog.getByLabel('Share link')).not.toHaveValue(link);
    const fresh = await dialog.getByLabel('Share link').inputValue();
    await r.goto(new URL(link).pathname);
    await expect(r.locator('#main-content').getByText('SCRIPT NOT FOUND').locator('visible=true')).toBeVisible();
    await r.goto(new URL(fresh).pathname);
    await expect(r.locator('#main-content').getByText('Read every word.').locator('visible=true')).toBeVisible();

    // Off closes it.
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await r.goto(new URL(fresh).pathname);
    await expect(r.locator('#main-content').getByText('SCRIPT NOT FOUND').locator('visible=true')).toBeVisible();
    await reader.close();
  });
});
