import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.1: a notification that arrives while the person is in the suite is held on the island for a few seconds, with Open
// (marks it read, goes to its place) and Dismiss. Desktop; the notification is written by the service role, as the database's own
// writers do, and reaches the bell through its live subscription. Opt-in: E2E_LOCAL_STACK=1.
test.describe('A live notification on the island (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('arrives, is held with Open and Dismiss, and Open goes to its place and marks it read', async ({ page, stack }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 860 });
    const sam = await stack.createUser({ label: 'notice' });
    await signInAs(page, sam);
    await page.goto('/settings');
    const island = page.getByRole('navigation', { name: 'Suite' });
    await expect(island).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('switch', { name: 'Quiet hours' })).toBeVisible({ timeout: 30_000 });
    // The bell's live subscription needs a moment to join after the page settles.
    await page.waitForTimeout(3000);

    const write = async (title: string) => (await stack.admin.from('notifications').insert({ user_id: sam.id, type: 'note', title, body: 'A note for you.', link: '/profile' }).select('id').single()).data!.id as string;

    const first = await write('Lena left you a note');
    const held = island.getByRole('status').filter({ hasText: 'Lena left you a note' });
    await expect(held).toBeVisible({ timeout: 15_000 });
    const controls = island.getByRole('group', { name: /Lena left you a note — controls/ });
    await expect(controls.getByRole('button', { name: 'Dismiss' })).toBeVisible();
    if (process.env.SHOTS) { await page.waitForTimeout(1200); await page.screenshot({ path: `${process.env.SHOTS}/island-live-notice.png` }); }

    await controls.getByRole('button', { name: 'Dismiss' }).click();
    await expect(held).toHaveCount(0);
    expect((await stack.admin.from('notifications').select('read').eq('id', first).single()).data!.read).toBe(false);

    const second = await write('The dock permit is still open');
    const controls2 = island.getByRole('group', { name: /The dock permit is still open — controls/ });
    await expect(controls2.getByRole('button', { name: 'Open' })).toBeVisible({ timeout: 15_000 });
    await controls2.getByRole('button', { name: 'Open' }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect.poll(async () => (await stack.admin.from('notifications').select('read').eq('id', second).single()).data!.read).toBe(true);
  });
});
