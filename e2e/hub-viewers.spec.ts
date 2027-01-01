import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// Features is a hub tab; a post is shown to its viewers only (everyone, contributors, admins), and an admin gives a badge on
// Admin › Users. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Hub viewers and badges (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const plain = `plain.${TAG}@journey.test`;
  const contrib = `contrib.${TAG}@journey.test`;
  const boss = `boss.${TAG}@journey.test`;
  const ids: string[] = [];
  let contribId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    await stack.createUser({ email: plain, password: PASSWORD, username: `plain${TAG}` });
    contribId = (await stack.createUser({ email: contrib, password: PASSWORD, username: `contrib${TAG}` })).id;
    const bossId = (await stack.createUser({ email: boss, password: PASSWORD, username: `boss${TAG}` })).id;
    await admin.from('profiles').update({ is_admin: true }).eq('id', bossId);
    await admin.from('profile_badges').insert({ user_id: contribId, badge: 'contributor' });
    for (const viewer of ['everyone', 'contributors', 'admins']) {
      const { data } = await admin.from('hub_posts').insert({ kind: 'feature', viewer, title: `Feature for ${viewer} ${TAG}`, body: 'b', published_at: new Date().toISOString() }).select('id').single();
      ids.push(data!.id);
    }
  });
  test.afterAll(async () => {
    await admin.from('hub_posts').delete().in('id', ids);
    await admin.from('profile_badges').delete().eq('user_id', contribId);
  });

  for (const [who, email, sees, hidden] of [
    ['a signed-in person', plain, ['everyone'], ['contributors', 'admins']],
    ['a contributor', contrib, ['everyone', 'contributors'], ['admins']],
    ['an admin', boss, ['everyone', 'contributors', 'admins'], []],
  ] as const) {
    test(`${who} sees the right Features posts`, async ({ page }) => {
      test.setTimeout(120_000);
      await signInAs(page, { email, password: PASSWORD });
      await page.goto('/?kind=feature');
      for (const v of sees) await expect(page.getByText(`Feature for ${v} ${TAG}`)).toBeVisible({ timeout: 30_000 });
      for (const v of hidden) await expect(page.getByText(`Feature for ${v} ${TAG}`)).toHaveCount(0);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/features-${who.replace(/\W+/g, '-')}.png` });
    });
  }

  test('an admin gives a badge on Admin › Users', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: boss, password: PASSWORD });
    await page.goto('/admin/users');
    const row = page.getByRole('row').filter({ hasText: `plain${TAG}` });
    await expect(row).toBeVisible({ timeout: 30_000 });
    await row.getByLabel(`Badges for plain${TAG}`).selectOption({ label: 'Give VIP' });
    await expect(row.getByText('VIP', { exact: true })).toBeVisible();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/badges-admin.png` });
  });
});
