import { test, expect } from '@playwright/test';

async function openSignupForm(page: import('@playwright/test').Page) {
  await page.goto('/auth');

  await page.getByRole('button', { name: /sign up/i }).first().click();
  await expect(page.getByRole('button', { name: /create account/i })).toBeVisible();
}

test.describe('Auth Validation', () => {
  test('signup form shows password length validation message for weak password', async ({ page }) => {
    await openSignupForm(page);

    await page.locator('input[name="email"]').fill('qa-validation-test@example.com');
    await page.locator('input[name="username"]').fill('qa_validation_test');
    await page.locator('input[name="password"]').fill('123');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page.getByText('Password must be at least 6 characters.')).toBeVisible();
  });

  test('signup form does not show the length message for a password meeting the minimum', async ({ page }) => {
    await openSignupForm(page);

    await page.locator('input[name="email"]').fill('qa-validation-test-2@example.com');
    await page.locator('input[name="username"]').fill('qa_validation_test_2');
    await page.locator('input[name="password"]').fill('123456');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page.getByText('Password must be at least 6 characters.')).not.toBeVisible();
  });

  // An input event can be lost while the page hydrates; the field must keep
  // its text when the next field is typed (it used to be blanked, which is why
  // e2e sign-ins flaked under load).
  test('an email whose input event was lost survives typing the password', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.getByRole('button', { name: /^sign in$/i }).last()).toBeEnabled();
    await page.locator('input[name="email"]').evaluate((el: HTMLInputElement) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, 'lost-event@example.com');
    });
    await page.locator('input[name="password"]').fill('a-long-enough-password');
    await expect(page.locator('input[name="email"]')).toHaveValue('lost-event@example.com');
  });

  // The same lost event, followed by a re-render before anything else is
  // typed (here, switching to Sign up and back; under load it was the session
  // or the address settling). A controlled field wrote its empty state back.
  test('an email whose input event was lost survives a re-render', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.getByRole('button', { name: /^sign in$/i }).last()).toBeEnabled();
    await page.locator('input[name="email"]').evaluate((el: HTMLInputElement) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, 'lost-event@example.com');
    });
    await page.getByRole('button', { name: /^sign up$/i }).first().click();
    await page.getByRole('button', { name: /^sign in$/i }).first().click();
    await expect(page.locator('input[name="email"]')).toHaveValue('lost-event@example.com');
  });

  // The sign-in choices are the project's own: a provider's button appears
  // exactly when Supabase Auth says it is on (lib/auth/providers.ts), so the
  // answer is set here rather than depending on which stack is behind the run.
  const providersOn = async (page: import('@playwright/test').Page, external: Record<string, boolean>) => {
    await page.route('**/auth/v1/settings', (route) => route.fulfill({ json: { external: { email: true, ...external } } }));
  };

  test('the sign-in page offers each provider the project has on, and only those', async ({ page }) => {
    await providersOn(page, { google: true, github: true, discord: false, spotify: true });
    await page.goto('/auth');
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue with Spotify' })).toBeVisible();
    await expect(page.getByRole('button', { name: /discord/i })).toHaveCount(0);
  });

  test('a provider that comes back with a reason says it on the sign-in page', async ({ page }) => {
    await providersOn(page, { google: true });
    await page.goto('/auth/callback?error=access_denied&error_description=The+user+denied+the+request');
    await expect(page).toHaveURL(/\/auth\?oauth_error=/);
    await expect(page.getByText(/sign-in was cancelled/i)).toBeVisible();
  });
});
