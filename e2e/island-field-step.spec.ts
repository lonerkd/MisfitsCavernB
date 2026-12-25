import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// The island steps between fields (3.58 IP4): with a field holding the keyboard the island is a dot, and a
// horizontal swipe on it moves focus to the next or previous field without dropping the keyboard.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Island field stepping (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  const user = { email: `step.${TAG}@journey.test`, id: '' };

  test.beforeAll(async ({ stack }) => {
    user.id = (await stack.createUser({ email: user.email, password: PASSWORD, username: `step${TAG}` })).id;
  });

  test('a swipe on the dot moves focus to the next field, and back', async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await signInAs(page, { email: user.email, password: PASSWORD });
    await page.goto('/settings');
    const fields = page.locator('input:visible:not([type=checkbox]):not([type=radio]):not([type=range]):not([disabled]):not([readonly]), textarea:visible');
    await expect(fields.nth(1)).toBeVisible({ timeout: 20_000 });
    const idOf = () => page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a ? `${a.tagName}|${a.getAttribute('name') ?? a.getAttribute('aria-label') ?? a.id}|${[...document.querySelectorAll('input,textarea')].indexOf(a as Element)}` : ''; });
    await fields.first().focus();
    await page.keyboard.type('a');
    const island = page.locator('.mc-taskbar');
    await expect(island).toHaveAttribute('data-mode', 'dot');
    const first = await idOf();
    const box = (await island.boundingBox())!;
    const y = box.y + box.height / 2, x = box.x + box.width / 2;
    // Real touch input (a mouse swipe would hover the island open, which a finger never does).
    const cdp = await ctx.newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', px: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y }] });
    const swipe = async (dx: number) => {
      await touch('touchStart', x); await touch('touchMove', x + dx / 2); await touch('touchMove', x + dx); await touch('touchEnd', x + dx);
      await page.waitForTimeout(200);
    };
    await swipe(-80);
    const second = await idOf();
    expect(second).not.toBe(first);
    await expect(island).toHaveAttribute('data-mode', 'dot'); // focus stayed in a field, so the dot held
    await swipe(80);
    expect(await idOf()).toBe(first);
    await ctx.close();
  });
});
