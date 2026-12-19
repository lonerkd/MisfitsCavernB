import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason } from './support/stack';

// Community: one page for your day, what's new, crew open to work, the suite's parts and numbers,
// and the house music; the old Today and Hub index land on it. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Community page (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  const user = { id: '', email: `cm.${TAG}@journey.test` };

  test.beforeAll(async ({ stack }) => {
    user.id = (await stack.createUser({ email: user.email, password: PASSWORD, username: `cm${TAG}` })).id;
  });

  test('signed out it asks for sign-in; signed in it holds every section and the old routes land on it', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/community');
    await expect(page).toHaveURL(/\/auth/);

    await page.fill('input[name="email"]', user.email);
    await page.fill('input[name="password"]', PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 30_000 });

    for (const old of ['/today', '/hub']) {
      await page.goto(old);
      // /hub is the old address of the updates feed, so it lands on that part of home.
      await expect(page).toHaveURL(old === '/hub' ? /\/#updates$/ : /\/$/);
    }
    // Signed in, `/` is Home (design upgrade Wave 3, #1093): its one h1 is "Home", under "The Cavern".
    await expect(page.getByRole('heading', { level: 1, name: 'Home', exact: true })).toBeVisible({ timeout: 30_000 });
    for (const name of ["What's new", 'People open to work', 'Music from the Cavern']) {
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible({ timeout: 30_000 });
    }

    // A share keeps its query string through the old Today route.
    await page.goto('/today?text=hello');
    await expect(page).toHaveURL(/\/\?text=hello/);
  });
});
