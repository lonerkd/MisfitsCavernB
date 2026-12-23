import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The Caps layer (owner, 2026-12-12): Tab is the project, Q–P are every
// suite app in spine order, 1–9 belong to the hovered/selected thing, and
// the Map lives on 0. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

const capsKey = (page: Page, key: string) =>
  page.evaluate((k) => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, modifierCapsLock: true, bubbles: true, cancelable: true })); }, key);
const capsOff = (page: Page) =>
  page.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keyup', { key: 'CapsLock', modifierCapsLock: false, bubbles: true })); });

test.describe('The Caps layer (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const owner = { id: '', email: `caps.${TAG}@journey.test` };
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `caps${TAG}` })).id;
    const { data: project } = await admin.from('projects')
      .insert({ title: `Caps ${TAG}`, creator_id: owner.id, status: 'production' }).select('id').single();
    projectId = project?.id ?? '';
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('creator_id', owner.id);
  });

  test('Q–P switch apps, Tab opens projects, 0 opens the Map, digits do not switch apps', async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/community');
    await expect(page.locator('html[data-keys-bound]')).toBeAttached({ timeout: 30_000 });

    await capsKey(page, 'CapsLock');
    await expect(page.locator('[data-taskbar]')).toHaveAttribute('data-island', 'caps', { timeout: 10_000 });
    // The middle window stands collapsed (2 apps) between the fixed
    // anchors and the right cluster; Home leads, named.
    await expect(page.locator('[data-taskbar]').getByRole('link', { name: 'Home', exact: true })).toBeVisible();
    await expect(page.locator('.mc-app-strip')).toHaveAttribute('data-deck-apps', '2');

    // The deck stands in the owner's order (2026-12-13): Home, Projects,
    // Search | Tool Map, Split | the apps in workflow order |
    // Notifications, Profile, Sound, Settings furthest right.
    // The Sound button mounts after the rest of the deck, so wait for it before reading the order.
    await expect(page.locator('[data-taskbar]').getByRole('button', { name: /^(Sound|Connect Spotify|Spotify)/ })).toBeAttached({ timeout: 30_000 });
    const deckLabels = await page.locator('[data-taskbar]').evaluate((nav) =>
      [...nav.querySelectorAll('a[aria-label], button[aria-label]')]
        .map((el) => el.getAttribute('aria-label') ?? '')
        .filter((label) => /^(Home|Switch project|Search \(|Tool map|Split screen|Write|Library|Prep|Shoot|Post|Release|Office|Lounge|Portfolio|Notifications|Profile|Sound|Connect Spotify|Spotify|Settings)/.test(label))
        .map((label) => label.replace(/, \d+ (new|unread)$/, '').replace(/ \(.*$/, '')));
    expect(deckLabels).toEqual([
      'Home', 'Switch project', 'Search', 'Tool map', 'Split screen',
      'Write', 'Library',
      'Notifications', 'Profile', expect.stringMatching(/^(Sound|Connect Spotify|Spotify)/), 'Settings',
    ]);

    // Hovering the middle with the mouse expands it to 6; leaving collapses
    // it back to the remembered count. A hidden app's Caps key still works
    // either way (P is Portfolio, past the window).
    await expect(async () => {
      await page.mouse.move(10, 10);
      await page.locator('.mc-app-strip').hover();
      await expect(page.locator('.mc-app-strip')).toHaveAttribute('data-deck-apps', '6', { timeout: 3_000 });
    }).toPass({ timeout: 20_000 });
    for (const name of ['Write', 'Library', 'Prep', 'Shoot', 'Post', 'Release']) {
      // The deck can fold back to 2 on a slow runner while the strip widens: leave, hover again and re-check.
      await expect(async () => {
        await page.mouse.move(10, 10);
        await page.locator('.mc-app-strip').hover();
        await expect(page.locator('[data-taskbar]').getByRole('link', { name, exact: true })).toBeVisible({ timeout: 3_000 });
      }).toPass({ timeout: 20_000 });
    }
    await page.mouse.move(10, 10);
    await expect(page.locator('.mc-app-strip')).toHaveAttribute('data-deck-apps', '2');
    await capsKey(page, 'P');
    await page.waitForURL((u) => u.pathname === '/portfolio', { timeout: 15_000 });
    await page.goto('/community');
    await expect(page.locator('html[data-keys-bound]')).toBeAttached({ timeout: 30_000 });
    await capsKey(page, 'CapsLock');
    await expect(page.locator('[data-taskbar]')).toHaveAttribute('data-island', 'caps', { timeout: 10_000 });

    // A digit is not an app any more: 1 with nothing hovered stays put.
    const url = page.url();
    await capsKey(page, '1');
    await page.waitForTimeout(500);
    expect(page.url()).toBe(url);

    // W is Write.
    await capsKey(page, 'W');
    await page.waitForURL((u) => u.pathname === '/editor', { timeout: 15_000 });
    await expect(page.locator('html[data-keys-bound]')).toBeAttached({ timeout: 30_000 });

    // Tab is the project picker; Escape closes it without switching.
    await capsKey(page, 'Tab');
    const list = page.getByRole('listbox', { name: 'Projects' });
    await expect(list).toBeVisible({ timeout: 15_000 });
    await capsKey(page, 'Escape');
    await expect(list).toBeHidden();

    // 0 is the Map (Escape put the deck away, so Caps Lock engages afresh).
    await capsOff(page);
    await capsKey(page, 'CapsLock');
    await capsKey(page, '0');
    await expect(page.locator('[data-tool-map]')).toBeVisible({ timeout: 15_000 });
    await capsKey(page, 'Escape');
    await capsOff(page);
    await ctx.close();
  });

  test('a hovered project card owns the digits: 2 opens it, and the deck names it', async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/projects');
    await expect(page.locator('html[data-keys-bound]')).toBeAttached({ timeout: 30_000 });
    const card = page.locator('[data-project-card]').first();
    await expect(card).toBeVisible({ timeout: 30_000 });
    // Hover is the context: the card wears the zone outline and the island
    // names what the digits will act on before any key is pressed.
    await card.hover();
    await expect(card).toHaveAttribute('data-mc-zone', 'hover');
    await capsKey(page, 'CapsLock');
    await expect(page.locator('[data-taskbar]')).toHaveAttribute('data-island', 'caps', { timeout: 10_000 });
    await expect(page.locator('[data-taskbar]')).toContainText(`Caps ${TAG}`);
    // 2 is "open" in the verb grammar, wherever the zone is.
    await capsKey(page, '2');
    await page.waitForURL((u) => u.pathname.startsWith('/projects/'), { timeout: 15_000 });
    await capsOff(page);
    await ctx.close();
  });

  test('a phone hold pins the zone without tapping it; a tap still opens', async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/projects');
    const card = page.locator('[data-project-card]').first();
    await expect(card).toBeVisible({ timeout: 30_000 });
    const box = await card.boundingBox();
    if (!box) throw new Error('project card has no box to hold');
    const x = box.x + box.width / 2;
    const y = box.y + Math.min(60, box.height / 2);
    const cdp = await ctx.newCDPSession(page);
    // Hold still past the long-press threshold (480ms in usePillZone):
    // the card pins — selected outline, deck owns its controls — and
    // releasing must not also fire the card's tap into the project.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 0 }] });
    await expect(card).toHaveAttribute('data-mc-pressing', 'true');
    await page.waitForTimeout(750);
    await expect(card).toHaveAttribute('data-mc-zone', 'selected');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(500);
    expect(new URL(page.url()).pathname).toBe('/projects');
    await expect(card).toHaveAttribute('data-mc-zone', 'selected');
    // A plain tap is untouched: it opens the project.
    await page.touchscreen.tap(x, y);
    await page.waitForURL((u) => u.pathname.startsWith('/projects/'), { timeout: 15_000 });
    await ctx.close();
  });

  test('Shift+Q–P opens secondary doors, ? opens the cheat sheet, S says the sync state', async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/community');
    await expect(page.locator('html[data-keys-bound]')).toBeAttached({ timeout: 30_000 });
    await capsKey(page, 'CapsLock');
    await expect(page.locator('[data-taskbar]')).toHaveAttribute('data-island', 'caps', { timeout: 10_000 });
    await capsKey(page, '?');
    await expect(page.getByText(/secondary door/i).first()).toBeVisible({ timeout: 15_000 });
    await page.keyboard.press('Escape');
    await capsKey(page, 'S');
    await expect(page.getByText(/waiting to send|nothing to undo/i).first()).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'E', shiftKey: true, modifierCapsLock: true, bubbles: true, cancelable: true })); });
    await page.waitForURL((u) => u.pathname === '/studio' && u.search.includes('section=boards'), { timeout: 15_000 });
    await capsOff(page);
    await ctx.close();
  });

  test('a rebound Caps key is saved and the sync state is said plainly', async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/settings');
    const writeKey = page.getByLabel('Write key');
    await expect(writeKey).toBeVisible({ timeout: 30_000 });
    // Swap Write onto Q (Home's key): the swap keeps one key, one app.
    await writeKey.selectOption('q');
    await expect(page.getByLabel('Home key')).toHaveValue('w');
    // The binding follows the account when the keymap migration is applied;
    // before that, Settings says it saved on this device only — never silent.
    await expect(page.getByText(/Synced with your account|Saved on this device only/).first())
      .toBeVisible({ timeout: 15_000 });
    // Reload: the device cache paints the same binding instantly.
    await page.reload();
    await expect(page.getByLabel('Write key')).toHaveValue('q', { timeout: 30_000 });
    await ctx.close();
  });

  test('a hovered share-visibility option owns the digits: 6 sets it, the link goes live', async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}&tab=share`);
    await expect(page.locator('html[data-keys-bound]')).toBeAttached({ timeout: 30_000 });
    // A deeper tool-internal zone (the Caps remainder slice): the visibility
    // option itself, hovered, publishes set-visibility on the share verb.
    const option = page.getByRole('radio', { name: /Anyone with the link/ });
    await expect(option).toBeVisible({ timeout: 30_000 });
    await option.hover();
    await expect(option).toHaveAttribute('data-mc-zone', 'hover');
    await capsKey(page, 'CapsLock');
    await expect(page.locator('[data-taskbar]')).toHaveAttribute('data-island', 'caps', { timeout: 10_000 });
    await expect(page.locator('[data-taskbar]')).toContainText('Anyone with the link');
    // 6 is "share" in the verb grammar, wherever the zone is: the same
    // handler the option's own click calls, so the share link goes live.
    await capsKey(page, '6');
    await expect(page.getByLabel('Share link', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(option).toHaveAttribute('aria-checked', 'true');
    await capsOff(page);
    await ctx.close();
  });
});
