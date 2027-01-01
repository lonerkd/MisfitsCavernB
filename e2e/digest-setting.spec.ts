import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.53: Settings › Notifications › Daily digest. The person switches it on, picks their time, and it is kept in their
// account (profiles.notification_prefs.digest) with their device's zone, so the worker counts the hour in their own morning.
// Opt-in: E2E_LOCAL_STACK=1. Screenshots go where SHOTS points (unset: none).
test.describe('Daily digest (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('switch on, set the time, reload: it is still there, stored with a zone', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'digest' });
    await signInAs(page, sam);
    await page.goto('/settings');
    const toggle = page.getByRole('switch', { name: 'Daily digest' });
    await expect(toggle).toHaveAttribute('aria-checked', 'false', { timeout: 30_000 });
    await expect(page.getByLabel('Daily digest time')).toHaveCount(0);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await page.getByLabel('Daily digest time').fill('07:30');
    await expect(page.getByText(/One push to your phone a day, at 07:30/)).toBeVisible();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/digest-settings.png` });

    await expect.poll(async () => {
      const p = (await stack.admin.from('profiles').select('notification_prefs').eq('id', sam.id).single()).data?.notification_prefs;
      return p ? { on: p.digest?.on, at: p.digest?.at, hasZone: typeof p.quiet?.tz === 'string' && p.quiet.tz.length > 0, quietOn: p.quiet?.on } : null;
    }).toEqual({ on: true, at: '07:30', hasZone: true, quietOn: false });

    await page.reload();
    await expect(page.getByRole('switch', { name: 'Daily digest' })).toHaveAttribute('aria-checked', 'true', { timeout: 30_000 });
    await expect(page.getByLabel('Daily digest time')).toHaveValue('07:30');

    await page.getByRole('switch', { name: 'Daily digest' }).click();
    await expect(page.getByLabel('Daily digest time')).toHaveCount(0);
  });

  test('the daily email summary: off by default, on shows the time, stored with a zone and kept on reload', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'email-digest' });
    await signInAs(page, sam);
    await page.goto('/settings');
    const toggle = page.getByRole('switch', { name: 'Email me a daily summary' });
    await expect(toggle).toHaveAttribute('aria-checked', 'false', { timeout: 30_000 });
    await expect(page.getByLabel('Daily digest time')).toHaveCount(0);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText(/One email a day at 08:00/)).toBeVisible();
    await page.getByLabel('Daily digest time').fill('06:45');
    await expect(page.getByText(/One email a day at 06:45/)).toBeVisible();
    await expect.poll(async () => {
      const p = (await stack.admin.from('profiles').select('notification_prefs').eq('id', sam.id).single()).data?.notification_prefs;
      return p ? { email: p.email_digest, at: p.digest?.at, pushDigest: p.digest?.on, hasZone: typeof p.quiet?.tz === 'string' && p.quiet.tz.length > 0 } : null;
    }).toEqual({ email: true, at: '06:45', pushDigest: false, hasZone: true });

    await page.reload();
    await expect(page.getByRole('switch', { name: 'Email me a daily summary' })).toHaveAttribute('aria-checked', 'true', { timeout: 30_000 });
    await page.getByRole('switch', { name: 'Email me a daily summary' }).click();
    await expect(page.getByLabel('Daily digest time')).toHaveCount(0);
  });
});
