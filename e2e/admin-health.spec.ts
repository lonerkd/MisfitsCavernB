import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Admin A3 (backlog 3.58): the Health screen sets the database's own size figures against the free plan and says
// what it cannot read (egress, Realtime). Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe.serial('Admin health (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  const boss = { id: '', email: `ah-boss.${TAG}@journey.test` };

  test.beforeAll(async ({ stack }) => {
    boss.id = (await stack.createUser({ email: boss.email, password: PASSWORD, username: `ahboss${TAG}` })).id;
    await stack.admin.from('profiles').update({ is_admin: true }).eq('id', boss.id);
  });
  test.afterAll(async ({ stack }) => {
    if (boss.id) await stack.admin.auth.admin.deleteUser(boss.id);
  });

  test('shows database size, storage and accounts against the plan, and names what is not shown', async ({ page }) => {
    test.setTimeout(180_000);
    await signInAs(page, { email: boss.email, password: PASSWORD });
    await page.goto('/admin/health');
    await expect(page.getByRole('meter', { name: 'Database size' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('meter', { name: 'File storage' })).toBeVisible();
    await expect(page.getByText('Largest tables')).toBeVisible();
    await expect(page.getByText(/Egress and Realtime are not shown/)).toBeVisible();
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/health.png` });
  });
});
