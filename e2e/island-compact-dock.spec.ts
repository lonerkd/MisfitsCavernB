import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Browser } from '@playwright/test';

// The island at a narrow width (island_v2, local runs have it on): a window under 760 px with a
// mouse and a touch phone alike get the compact dock and no tab bar (the island is the one surface at every size).
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const NARROW_DESK = { viewport: { width: 700, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const SIDEWAYS_PHONE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true };

test.describe('Compact dock (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  const user = { id: '', email: `cd.${TAG}@journey.test` };

  test.beforeAll(async ({ stack }) => {
    user.id = (await stack.createUser({ email: user.email, password: PASSWORD, username: `cd${TAG}` })).id;
  });

  const open = async (browser: Browser, opts: object) => {
    const page = await (await browser.newContext(opts)).newPage();
    await signInAs(page, { email: user.email, password: PASSWORD });
    await page.goto('/community');
    return page;
  };

  test('a narrow window with a mouse has the dock and no tab bar', async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await open(browser, NARROW_DESK);
    const nav = page.locator('nav[aria-label="Suite"][data-taskbar]');
    const dock = page.locator('[data-taskbar] .mc-taskbar');
    await expect(dock).toBeVisible({ timeout: 30_000 });
    await expect(nav).toHaveAttribute('data-compact', 'true');
    await expect(page.locator('[data-mobile-tabbar]')).toHaveCount(0);
    // It fits the window, and the page makes room for it.
    const box = await dock.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(700);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(700);
    expect(await page.evaluate(() => parseInt(getComputedStyle(document.documentElement).getPropertyValue('--taskbar-height'), 10))).toBeGreaterThan(0);
    // A mouse going straight to Capture gets Capture: the island opening under the pointer must not swallow the press.
    await dock.getByRole('button', { name: 'Capture' }).click();
    await expect(page.getByRole('dialog', { name: 'Capture' })).toBeVisible({ timeout: 10_000 });
  });

  test('a touch phone has the compact dock, with Capture, and no tab bar', async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await open(browser, PHONE);
    const dock = page.locator('[data-taskbar] .mc-taskbar');
    await expect(dock).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('nav[aria-label="Suite"][data-taskbar]')).toHaveAttribute('data-compact', 'true');
    await expect(page.locator('[data-mobile-tabbar]')).toHaveCount(0);
    await expect(dock.getByRole('button', { name: 'Capture' })).toBeVisible();
    await expect.poll(async () => { const b = (await dock.boundingBox())!; return b.x >= 0 && b.x + b.width <= 390; }).toBe(true);
  });

  // The opened deck's app row is wider than a phone: it scrolls sideways with no scrollbar, so the edge that still hides
  // apps fades, and the fade moves to the other side once the row is scrolled to its end (3.89).
  test('on a phone the opened deck’s app row shows that it goes on, and scrolls to the rest', async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await open(browser, PHONE);
    const dock = page.locator('[data-taskbar] .mc-taskbar');
    await expect(dock).toBeVisible({ timeout: 30_000 });
    await dock.getByRole('button', { name: /^Open the island/ }).tap();
    await expect(page.locator('[data-deck="true"]')).toBeVisible({ timeout: 10_000 });
    const row = page.locator('[data-deck="true"] .mc-edge-fade').first();
    await expect(row).toBeVisible();
    const fits = await row.evaluate((el) => el.scrollWidth <= el.clientWidth);
    test.skip(fits, 'the app row fits this screen, so there is nothing to show');
    await expect(row).toHaveAttribute('data-more-right', 'true');
    await row.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
    await expect(row).toHaveAttribute('data-more-left', 'true');
    await expect(row).not.toHaveAttribute('data-more-right', 'true');
    await page.screenshot({ path: 'test-results/island-row-phone.png' });
    // The fade is a mask on the row, and the project list opens from inside it: the list must still be there to tap.
    await row.evaluate((el) => { el.scrollLeft = 0; });
    await expect(row).toHaveAttribute('data-more-right', 'true');
    await row.getByRole('button', { name: 'Switch project' }).tap();
    const list = page.getByRole('listbox', { name: 'Projects' });
    await expect(list).toBeVisible();
    await expect.poll(() => list.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + 20);
      return !!hit && el.contains(hit);
    })).toBe(true);
  });

  // Wider than 760 px, so it gets the desk dock: it is still a phone, and Capture comes with it.
  test('a phone held sideways keeps Capture beside the island, at rest and open', async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await open(browser, SIDEWAYS_PHONE);
    const dock = page.locator('[data-taskbar] .mc-taskbar');
    const capture = dock.getByRole('button', { name: 'Capture' });
    await expect(capture).toBeInViewport({ timeout: 30_000 });
    await dock.locator('[class*="handle"]').first().tap();
    await expect(page.locator('[data-deck="true"]')).toBeVisible({ timeout: 10_000 });
    await capture.tap();
    await expect(page.getByRole('dialog', { name: 'Capture' })).toBeInViewport({ timeout: 10_000 });
  });
});
