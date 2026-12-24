import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Settings › Sign-in methods (BACKLOG 3.82): what a signed-in person is offered
// for each provider the project has on, and what a refused connect says. The
// provider list is answered here; the refusal is the local Auth server's own.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Settings sign-in methods (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  const person = { id: '', email: `methods.${TAG}@journey.test`, username: `methods${TAG}` };

  test.beforeAll(async ({ stack }) => {
    person.id = (await stack.createUser({ email: person.email, password: PASSWORD, username: person.username })).id;
  });
  test.afterAll(async ({ stack }) => {
    if (person.id) await stack.admin.auth.admin.deleteUser(person.id);
  });

  test('email shows connected, each provider on offers Connect, and a refused connect says why', async ({ page }) => {
    test.setTimeout(90_000);
    await page.route('**/auth/v1/settings', (route) => route.fulfill({ json: { external: { email: true, google: true, github: true, discord: false, spotify: true } } }));
    await signInAs(page, { email: person.email, password: PASSWORD });
    await page.goto('/settings#settings-sign-in-methods');
    const section = page.locator('#settings-sign-in-methods');
    await expect(section.getByText(person.email)).toBeVisible({ timeout: 15_000 });
    for (const name of ['Google', 'GitHub', 'Spotify']) {
      await expect(section.getByRole('button', { name: `Connect ${name}`, exact: true })).toBeVisible();
    }
    await expect(section.getByText('Discord')).toHaveCount(0);

    await section.getByRole('button', { name: 'Connect GitHub' }).click();
    await expect(page.getByText(/isn’t switched on for the Cavern yet/)).toBeVisible({ timeout: 15_000 });
  });
});
