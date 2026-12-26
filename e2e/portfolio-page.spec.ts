import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Browser } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// A person's own portfolio page, in a real browser against a local stack: off until the owner publishes it from the manage screen;
// then a signed-out visitor sees the person and ONLY their public pieces; link only is reachable but told not to be indexed;
// off is a not-found again. A piece's own page shows its cover. Covers are picked from the Library, never pasted as a
// raw link. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const COVER = 'https://images.example.com/still.jpg';

test.describe('A person’s portfolio page (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `pp-owner.${TAG}@journey.test`, name: `ppowner${TAG}` };
  let publicToken: string;
  let filmToken: string;

  const signIn = async (browser: Browser) => {
    const page = await (await browser.newContext()).newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    return page;
  };
  const visitor = async (browser: Browser) => (await browser.newContext()).newPage();
  const robots = (page: import('@playwright/test').Page) => page.locator('meta[name="robots"]').getAttribute('content');

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const data = await stack.createUser({ email: owner.email, password: PASSWORD, username: owner.name });
    owner.id = data.id;
    await admin.from('profiles').update({ role: 'Director', bio: 'Short films about water.' }).eq('id', owner.id);
    const pub = await admin.from('portfolio_projects').insert({ user_id: owner.id, title: 'Public Film', visibility: 'public', cover_url: COVER, year: 2026 }).select('share_token').single();
    if (pub.error) throw pub.error;
    publicToken = pub.data.share_token;
    const rest = await admin.from('portfolio_projects').insert([
      { user_id: owner.id, title: 'Link Only Film', visibility: 'unlisted' },
      { user_id: owner.id, title: 'Private Film', visibility: 'private' },
    ]);
    if (rest.error) throw rest.error;
    // Two films the owner made: one public (listed as a credit, linking to its own page), one private (never).
    const film = await admin.from('projects').insert({ title: `Pier Film ${TAG}`, creator_id: owner.id, status: 'pre-production', visibility: 'public' }).select('id, share_token').single();
    if (film.error) throw film.error;
    filmToken = film.data.share_token;
    const hidden = await admin.from('projects').insert({ title: `Hidden Film ${TAG}`, creator_id: owner.id, status: 'pre-production', visibility: 'private' });
    if (hidden.error) throw hidden.error;
    // Library images the owner can pick a cover from: a linked still, and an upload that is not published yet.
    const stillId = randomUUID();
    const library = await admin.from('media').insert([
      { id: randomUUID(), project_id: film.data.id, kind: 'image', title: 'Harbour cover still', external_url: 'https://images.example.com/harbour.jpg', shared: false, created_by: owner.id },
      { project_id: film.data.id, kind: 'image', title: 'Unpublished still', id: stillId, storage_path: `${film.data.id}/${stillId}/unpublished.jpg`, shared: false, created_by: owner.id },
    ]);
    if (library.error) throw library.error;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('creator_id', owner.id);
    await admin.from('portfolio_projects').delete().eq('user_id', owner.id);
  });

  test('off by default: a visitor gets a not-found', async ({ browser }) => {
    const page = await visitor(browser);
    await page.goto(`/u/${owner.name}`);
    // The route streams its shell before the page decides, so the status is 200 with the not-found screen: never the person.
    await expect(page.getByText("This page doesn't exist.")).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: owner.name })).toHaveCount(0);
  });

  test('the owner publishes it from the manage screen; a visitor sees the person and only the public piece', async ({ browser }) => {
    const me = await signIn(browser);
    await me.goto('/portfolio/manage');
    const select = me.getByLabel('Your page', { exact: true });
    await select.selectOption('public');
    await expect(me.getByRole('link', { name: new RegExp(`/u/${owner.name}$`) })).toBeVisible();

    const page = await visitor(browser);
    await page.goto(`/u/${owner.name}`);
    await expect(page.getByRole('heading', { level: 1, name: owner.name })).toBeVisible();
    await expect(page.getByText('Short films about water.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Public Film' })).toBeVisible();
    await expect(page.getByText('Link Only Film')).toHaveCount(0);
    await expect(page.getByText('Private Film')).toHaveCount(0);
    expect(await robots(page)).toContain('index');
    expect(await robots(page)).not.toContain('noindex');

    // Credits: the public film is listed and links to the film's own page; the private one is not there at all.
    const credits = page.getByRole('region', { name: 'Credits' });
    await expect(credits.getByText(`Pier Film ${TAG}`)).toBeVisible();
    await expect(credits.getByRole('link', { name: new RegExp(`Pier Film ${TAG}`) })).toHaveAttribute('href', `/shared/${filmToken}`);
    await expect(page.getByText(`Hidden Film ${TAG}`)).toHaveCount(0);

    // Reachable from inside the suite: the owner's portfolio links to their page, and their crew page does too.
    await me.goto('/portfolio');
    await expect(me.getByRole('link', { name: 'Your public page →' })).toHaveAttribute('href', `/u/${owner.name}`);
    await me.goto(`/crew/${owner.id}`);
    await expect(me.getByRole('link', { name: 'Public page' })).toHaveAttribute('href', `/u/${owner.name}`);

    // The directory lists a public page and links to it; a search page is never indexed, the plain directory is.
    const dir = await visitor(browser);
    await dir.goto(`/portfolios?q=${owner.name}`);
    await expect(dir.getByRole('link', { name: new RegExp(owner.name) })).toHaveAttribute('href', `/u/${owner.name}`);
    expect(await robots(dir)).toContain('noindex');
    await dir.goto('/portfolios');
    expect(await robots(dir)).not.toContain('noindex');
  });


  // BACKLOG 3.44: the person's page and the manage screen at a phone's width and a desk's: nothing runs off the side, and the content is there.
  for (const [label, width, height] of [['phone 390', 390, 844], ['desktop 1440', 1440, 900]] as const) {
    test(`the public page and the manage screen fit at ${label}`, async ({ browser }) => {
      const sideways = (p: import('@playwright/test').Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const me = await (await browser.newContext({ viewport: { width, height } })).newPage();
      await signInAs(me, { email: owner.email, password: PASSWORD });
      await me.goto('/portfolio/manage');
      await me.getByLabel('Your page', { exact: true }).selectOption('public');
      await expect(me.getByRole('link', { name: new RegExp(`/u/${owner.name}$`) })).toBeVisible();
      expect(await sideways(me)).toBeLessThanOrEqual(1);

      const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
      await page.goto(`/u/${owner.name}`);
      await expect(page.getByRole('heading', { level: 1, name: owner.name })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Public Film' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Credits' })).toBeVisible();
      expect(await sideways(page)).toBeLessThanOrEqual(1);
    });
  }
  test('link only is reachable but told not to be indexed; off is a not-found again', async ({ browser }) => {
    const me = await signIn(browser);
    await me.goto('/portfolio/manage');
    await me.getByLabel('Your page', { exact: true }).selectOption('unlisted');
    await expect(me.getByText(/Link only: /)).toBeVisible();
    // The opt-out: reachable by name (below) but not in the directory.
    const dir = await visitor(browser);
    await dir.goto(`/portfolios?q=${owner.name}`);
    await expect(dir.getByText(/No portfolio matches/)).toBeVisible();

    const page = await visitor(browser);
    await page.goto(`/u/${owner.name}`);
    await expect(page.getByRole('heading', { level: 1, name: owner.name })).toBeVisible();
    expect(await robots(page)).toContain('noindex');

    await me.getByLabel('Your page', { exact: true }).selectOption('off');
    await expect(me.getByText(/Off: /)).toBeVisible();
    const again = await visitor(browser);
    await again.goto(`/u/${owner.name}`);
    await expect(again.getByText("This page doesn't exist.")).toBeVisible();
    // With the page off the owner is offered to publish it, and there is no link to a page that is not there.
    await me.goto('/portfolio');
    await expect(me.getByRole('link', { name: 'Publish your page →' })).toBeVisible();
    await expect(me.getByRole('link', { name: 'Your public page →' })).toHaveCount(0);
  });

  test('covers are picked from the Library: no raw cover link fields, and an unpublished upload says why it cannot be one', async ({ browser }) => {
    const me = await signIn(browser);
    await me.goto('/portfolio/manage');
    await expect(me.getByRole('button', { name: /Choose a cover for Private Film from your Library$/ })).toBeVisible();
    // The cover is no longer a paste-a-link field, on a piece or on the new-piece form.
    await expect(me.getByLabel(/Cover image/)).toHaveCount(0);
    await expect(me.getByPlaceholder(/Cover image link/)).toHaveCount(0);
    // The media link stays a link: the piece itself lives elsewhere.
    await expect(me.getByLabel('Media link for Private Film')).toBeVisible();
    // The visibility, media type, title and link controls are the shared Select and Input.
    await expect(me.getByRole('combobox', { name: 'Who can see Private Film' })).toBeVisible();
    await expect(me.getByRole('combobox', { name: 'Media link type for Private Film' })).toBeVisible();
    if (process.env.SHOTS) await me.screenshot({ path: `${process.env.SHOTS}/portfolio-manage-${process.env.SHOT_LABEL ?? 'after'}.png`, fullPage: true });

    await me.getByRole('button', { name: /Choose a cover for Private Film from your Library$/ }).click();
    const dialog = me.getByRole('dialog');
    await expect(dialog.getByText(/Include in share link/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Unpublished still cannot be a cover yet/ })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Use Harbour cover still as the cover for Private Film' }).click();
    await expect(me.getByRole('dialog')).toHaveCount(0);
    await expect(me.getByAltText('Cover of Private Film')).toHaveAttribute('src', 'https://images.example.com/harbour.jpg');
    const saved = await admin.from('portfolio_projects').select('cover_url').eq('user_id', owner.id).eq('title', 'Private Film').single();
    expect(saved.data?.cover_url).toBe('https://images.example.com/harbour.jpg');
  });

  test('a piece’s own page shows its cover', async ({ browser }) => {
    const page = await visitor(browser);
    await page.goto(`/p/${publicToken}`);
    await expect(page.locator(`img[src="${COVER}"]`)).toHaveCount(1);
  });

  test('a failed read is said, with a retry; it is never “nothing there”', async ({ browser }) => {
    const me = await signIn(browser);
    // The list and the page setting fail; each says so instead of loading for ever or reading as empty or off.
    await me.route(/\/rest\/v1\/(portfolio_projects|rpc\/get_my_portfolio_page)/, (r) => r.abort());
    await me.goto('/portfolio/manage');
    await expect(me.getByText(/Could not load your portfolio/)).toBeVisible();
    await expect(me.getByText(/Could not load your page setting/)).toBeVisible();
    await expect(me.getByText('No portfolio projects yet')).toHaveCount(0);
    await expect(me.getByText(/You have no page/)).toHaveCount(0);
    await me.unroute(/\/rest\/v1\/(portfolio_projects|rpc\/get_my_portfolio_page)/);
    // Each retry removes its own button, so take the first until none is left.
    const retries = me.getByRole('button', { name: 'Try again' });
    await retries.first().click();
    await retries.first().click();
    await expect(me.getByLabel('Your page', { exact: true })).toBeVisible();
    await expect(me.getByText('Public Film')).toBeVisible();

    const page = await visitor(browser);
    await page.route(/\/rest\/v1\/rpc\/get_shared_portfolio/, (r) => r.abort());
    await page.goto(`/p/${publicToken}`);
    await expect(page.getByText(/Could not load this portfolio/)).toBeVisible();
    await expect(page.getByText('PORTFOLIO NOT FOUND')).toHaveCount(0);
    await page.unroute(/\/rest\/v1\/rpc\/get_shared_portfolio/);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Public Film' }).first()).toBeVisible();
    await page.goto('/p/nothing-here');
    await expect(page.getByRole('link', { name: /browse portfolios/i })).toHaveAttribute('href', '/portfolios');
  });

  test('an image piece is shown as an image, with no play button', async ({ browser }) => {
    const piece = await admin.from('portfolio_projects').select('id').eq('share_token', publicToken).single();
    const media = await admin.from('portfolio_media').insert({ project_id: piece.data!.id, title: 'Harbour', media_type: 'image', url: COVER });
    if (media.error) throw media.error;
    const page = await visitor(browser);
    await page.goto(`/p/${publicToken}`);
    await expect(page.getByText('1 PIECE')).toBeVisible();
    await page.getByRole('button', { name: 'View Harbour' }).click();
    await expect(page.getByRole('dialog').locator(`img[src="${COVER}"]`)).toHaveCount(1);
    await expect(page.getByRole('dialog').getByText(/open media/i)).toHaveCount(0);
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
