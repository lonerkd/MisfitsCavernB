import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// A read that fails must say so. Home used to show "No shoot days coming up" and "Nothing assigned to you" after a failed read,
// and Projects and Jobs showed the browser's raw "TypeError: Failed to fetch" when the connection dropped.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();

test.describe('Failed reads say so (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient; let userId = ''; let email = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    email = `lf.${Date.now()}@journey.test`;
    userId = (await stack.createUser({ email, password: PASSWORD, username: `lf${Date.now().toString(36)}` })).id;
  });

  test.afterAll(async () => { if (admin && userId) await admin.auth.admin.deleteUser(userId); });

  test('Home: a failed read is not an empty day, and Try again reads again', async ({ page }) => {
    test.setTimeout(90_000);
    await signInAs(page, { email, password: PASSWORD });
    let failing = true;
    await page.route('**/rest/v1/**', (r) => (failing ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' }) : r.continue()));
    await page.goto('/');
    const tasks = page.locator('section[aria-labelledby="today-tasks"]');
    await expect(tasks.getByRole('alert')).toContainText('Couldn’t load this', { timeout: 30_000 });
    await expect(page.getByText('Nothing assigned to you.')).toHaveCount(0);
    await expect(page.getByText('No shoot days coming up.')).toHaveCount(0);
    failing = false;
    await tasks.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('Nothing assigned to you.')).toBeVisible({ timeout: 30_000 });
  });

  test('Projects and Jobs: a dropped connection is said plainly', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email, password: PASSWORD });
    await page.route('**/rest/v1/**', (r) => r.abort('internetdisconnected'));
    await page.goto('/projects');
    await expect(page.getByText('The connection dropped', { exact: false })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Failed to fetch')).toHaveCount(0);
    await page.goto('/jobs');
    await expect(page.getByText('The connection dropped', { exact: false })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Failed to fetch')).toHaveCount(0);
  });
});
