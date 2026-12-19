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

  // The sign-in choices behind their flags. google_signin is on everywhere since the Google client went into
  // Supabase Auth (2026-12-13); Discord is off on previews, so a deployed check looks for Google only.
  test('the sign-in page offers Continue with Google', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  });

  test('a local build offers Continue with Google beside Discord', async ({ page }) => {
    test.skip(!!(process.env.PLAYWRIGHT_BASE_URL || process.env.E2E_BASE_URL), 'Discord is off on previews.');
    await page.goto('/auth');
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    await expect(page.getByRole('button', { name: /discord/i })).toBeVisible();
  });
});
