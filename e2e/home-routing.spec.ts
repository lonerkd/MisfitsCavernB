import { test, expect, stackEnabled, stackSkipReason } from './support/stack';

// One address, two surfaces (design upgrade Wave 3): "/" is the landing when signed out — hero, pipeline, totals —
// and Home when signed in: resume first, a product head, your day, what is new, crew and music, with no marketing
// poster and no stats ticker. The island stays off the public landing. The old /community address lands on it.
// Opt-in: E2E_LOCAL_STACK=1 (see e2e/support/stack.ts).
test.describe('Home routing (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a signed-in person gets their home at "/", and the old addresses land there', async ({ page, stack }) => {
    const user = await stack.createUser({ label: 'home' });
    await stack.signIn(page, user);
    for (const old of ['/community', '/today', '/hub']) {
      await page.goto(old);
      // /hub is the old address of the updates feed, so it lands on that part of home.
      await expect(page).toHaveURL(old === '/hub' ? /\/#updates$/ : /\/$/);
    }
    await expect(page.getByRole('heading', { name: "What's new", exact: true })).toBeVisible({ timeout: 30_000 });
    // The sales story is for people who have not signed in: no hero poster, no tagline.
    await expect(page.getByRole('link', { name: 'Enter The Cavern' })).toHaveCount(0);
    await expect(page.getByText('The creative space for every part of any project, the hardest parts included.')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Your projects' }).first()).toBeVisible();
  });

  test('on a phone the same page opens, with no second "front page" entry in the menu', async ({ browser, stack }) => {
    const user = await stack.createUser({ label: 'homephone' });
    // An unread "What's new" post renames the island's link to "Home, 1 new". The full tier shares a database,
    // so one published by an earlier spec may or may not be there: this test publishes its own, so it always is.
    const post = await stack.admin.from('hub_posts').insert({ kind: 'update', title: `Home badge ${user.id}`, body: 'Unread.', published_at: new Date().toISOString() }).select('id').single();
    expect(post.error).toBeNull();
    // The phone layout follows a touch pointer, not only the width.
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    try {
      await stack.signIn(page, user);
      await page.goto('/');
      await expect(page.getByRole('heading', { name: "What's new", exact: true })).toBeVisible({ timeout: 30_000 });
      const island = page.getByRole('navigation', { name: 'Suite' });
      await island.getByRole('button', { name: /^Open the island/ }).tap();
      // The count loads after the menu opens: wait for it, so the name is the badged one every run.
      await expect(island.getByRole('link', { name: /^Home, \d+ new$/ })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Front page' })).toHaveCount(0);
    } finally {
      await ctx.close();
      await stack.admin.from('hub_posts').delete().eq('id', post.data!.id);
    }
  });

  test('a signed-out visitor still gets the landing at the domain', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Enter The Cavern' }).first()).toBeVisible();
    // Public page, no app chrome: the island does not render for a guest.
    await expect(page.getByRole('navigation', { name: 'Suite' })).toHaveCount(0);
  });
});
