import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.53 slice 5: Settings › Notifications has a switch for each kind. Switching one off is kept in the account
// (profiles.notification_prefs.kinds) and the bell no longer shows that kind. Opt-in: E2E_LOCAL_STACK=1.
test.describe('A switch for each notification kind (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('switch the permit notice off: stored, kept on reload, the other alerts stay on', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'kinds' });
    await signInAs(page, sam);
    await page.goto('/settings');
    const permit = page.getByRole('switch', { name: 'Permit still open' });
    await expect(permit).toHaveAttribute('aria-checked', 'true', { timeout: 30_000 });
    await permit.click();
    await expect(permit).toHaveAttribute('aria-checked', 'false');

    await expect.poll(async () =>
      (await stack.admin.from('profiles').select('notification_prefs').eq('id', sam.id).single()).data?.notification_prefs?.kinds,
    ).toEqual({ permit: false });

    await page.reload();
    await expect(page.getByRole('switch', { name: 'Permit still open' })).toHaveAttribute('aria-checked', 'false', { timeout: 30_000 });
    await expect(page.getByRole('switch', { name: 'Edit notes before lock' })).toHaveAttribute('aria-checked', 'true');
  });
});
