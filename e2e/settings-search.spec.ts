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

    // Typing has one control (3.72): the While typing dial, not a second switch that could disagree with it.
    await search.fill('typing');
    await expect(page.getByText('While typing', { exact: true })).toBeVisible();
    await expect(page.getByText('Dot while typing', { exact: true })).toHaveCount(0);

    await search.fill('zzzznope');
    await expect(page.getByText(/Nothing in settings matches/)).toBeVisible();

    await page.getByRole('button', { name: 'Clear settings search' }).click();
    await expect(page.getByRole('heading', { name: 'Account', exact: true })).toBeVisible();
  });

  test('on a phone the search placeholder fits its field (3.89)', async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAs(page, { email: person.email, password: PASSWORD });
    await page.goto('/settings');
    const search = page.getByLabel('Search settings');
    await expect(search).toBeVisible({ timeout: 15_000 });
    const fit = await search.evaluate((el) => {
      const input = el as HTMLInputElement;
      const cs = getComputedStyle(input);
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const room = input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return { text: ctx.measureText(input.placeholder).width, room };
    });
    expect(fit.text).toBeLessThanOrEqual(fit.room);
  });

  // Connecting a sign-in method returns to its section by anchor, and the chips
  // jump by the same ids: neither may land under the sticky search bar.
  test('a section reached by anchor or chip stands clear of the sticky bar', async ({ page }) => {
    test.setTimeout(90_000);
    await signInAs(page, { email: person.email, password: PASSWORD });
    const bar = page.getByRole('navigation', { name: 'Settings sections' });
    const clearOfBar = (name: string) => expect.poll(async () => {
      const heading = await page.getByRole('heading', { name, exact: true }).boundingBox();
      const nav = await bar.boundingBox();
      return heading && nav ? heading.y - (nav.y + nav.height) : -999;
    }, { timeout: 15_000 }).toBeGreaterThan(0);

    await page.goto('/settings#settings-sign-in-methods');
    // Wait for the jump itself, or the check passes on the page before it scrolls.
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 15_000 }).toBeGreaterThan(200);
    await clearOfBar('Sign-in methods');
    await bar.getByRole('button', { name: 'Appearance' }).click();
    await clearOfBar('Appearance');
    await bar.getByRole('button', { name: 'Sign-in methods' }).click();
    await clearOfBar('Sign-in methods');
  });
});
