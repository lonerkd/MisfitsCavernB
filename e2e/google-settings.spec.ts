import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Settings › Google on a stack with no Google project (CI and local): the section is there for a signed-in person,
// says plainly that Google is not set up, offers no button that would fail, and the routes answer honestly
// (signed out: 401; signed in: not configured, no account). The connected states are covered by the component test;
// a real Google sign-in needs the owner's OAuth client. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Settings › Google (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  const person = { id: '', email: `google.${TAG}@journey.test`, username: `google${TAG}` };

  test.beforeAll(async ({ stack }) => {
    person.id = (await stack.createUser({ email: person.email, password: PASSWORD, username: person.username })).id;
  });
  test.afterAll(async ({ stack }) => {
    if (person.id) await stack.admin.auth.admin.deleteUser(person.id);
  });

  test('signed out, the status route refuses', async ({ request }) => {
    const res = await request.get('/api/google/status');
    expect(res.status()).toBe(401);
  });

  test('signed in, Settings says Google is not set up and offers nothing that would fail', async ({ page }) => {
    test.setTimeout(90_000);
    await signInAs(page, { email: person.email, password: PASSWORD });
    const status = await page.request.get('/api/google/status');
    expect(status.status()).toBe(200);
    expect(await status.json()).toMatchObject({ configured: false, account: null });

    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Google' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Google isn’t set up on this site yet.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Connect Google/ })).toHaveCount(0);

    const connect = await page.request.post('/api/google/connect', { data: { features: ['gmail'] } });
    expect(connect.status()).toBe(503);
  });
});
