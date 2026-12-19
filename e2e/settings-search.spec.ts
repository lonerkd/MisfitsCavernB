import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Settings search, sections and the island dials (owner, Dec 12–13): the dial
// someone came for is one word away, House defaults stands at the top, and
// the island's own section carries its dials. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Settings search and island dials (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  const person = { id: '', email: `settings.${TAG}@journey.test`, username: `settings${TAG}` };

  test.beforeAll(async ({ stack }) => {
    person.id = (await stack.createUser({ email: person.email, password: PASSWORD, username: person.username })).id;
  });
  test.afterAll(async ({ stack }) => {
    if (person.id) await stack.admin.auth.admin.deleteUser(person.id);
  });

  test('search filters to the dial; House defaults and the Island section stand', async ({ page }) => {
    test.setTimeout(90_000);
    await signInAs(page, { email: person.email, password: PASSWORD });
    await page.goto('/settings');
    await expect(page.getByRole('button', { name: /^House defaults Reset/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Island' })).toBeVisible();

    const search = page.getByLabel('Search settings');
    await search.fill('dot holds');
    await expect(page.getByText('Dot holds', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Account', exact: true })).toHaveCount(0);

    await search.fill('zzzznope');
    await expect(page.getByText(/Nothing in settings matches/)).toBeVisible();

    await page.getByRole('button', { name: 'Clear settings search' }).click();
    await expect(page.getByRole('heading', { name: 'Account', exact: true })).toBeVisible();
  });
});
