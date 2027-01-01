import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// Help lives at /help (a case at /help/<id>), the old /hub/help links still arrive there, and the Home footer links it next to Terms.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Help at /help (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const email = `help.${TAG}@journey.test`;
  let caseId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `help${TAG}` })).id;
    caseId = (await admin.from('support_cases').insert({ subject: `Where is my script ${TAG}`, opened_by: userId }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    await admin.from('support_cases').delete().eq('id', caseId);
  });

  for (const [label, viewport] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]] as const) {
    test(`the page, a case, the old link and the footer link work on ${label}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(viewport);
      await signInAs(page, { email, password: PASSWORD });
      await page.goto('/help');
      await expect(page.getByText(`Where is my script ${TAG}`)).toBeVisible({ timeout: 30_000 });
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/help-${label}.png` });
      await page.getByText(`Where is my script ${TAG}`).click();
      await expect(page).toHaveURL(new RegExp(`/help/${caseId}$`));
      await expect(page.getByRole('heading', { name: `Where is my script ${TAG}` })).toBeVisible({ timeout: 20_000 });
      await page.goto('/hub/help');
      await expect(page).toHaveURL(/\/help$/);
      await expect(page.getByText(`Where is my script ${TAG}`)).toBeVisible({ timeout: 20_000 });
      await page.goto(`/hub/help/${caseId}`);
      await expect(page).toHaveURL(new RegExp(`/help/${caseId}$`));
      // Let the old-link redirect finish before leaving the page: a redirect still settling can abort the next navigation.
      await expect(page.getByRole('heading', { name: `Where is my script ${TAG}` })).toBeVisible({ timeout: 20_000 });
      await page.goto('/');
      const help = page.locator('footer').filter({ hasText: 'Terms' }).getByRole('link', { name: 'Help' });
      await help.scrollIntoViewIfNeeded();
      await expect(page.locator('footer').filter({ hasText: 'Terms' }).getByRole('link', { name: 'Terms' })).toBeVisible();
      if (process.env.SHOTS) await page.locator('footer').filter({ hasText: 'Terms' }).screenshot({ path: `${process.env.SHOTS}/help-footer-${label}.png` });
      await help.click();
      await expect(page).toHaveURL(/\/help$/);
    });
  }
});
