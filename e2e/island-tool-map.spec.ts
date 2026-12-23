import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The Map (owner, 2026-12-11; key moved 2026-12-12): Caps+0 opens the tool
// switcher — a fixed spatial floorplan, previous place pre-highlighted so 0 then Enter
// bounces. Type dims in place; Enter goes to the named tool. Opt-in:
// E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

const capsKey = (page: Page, key: string) =>
  page.evaluate((k) => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, modifierCapsLock: true, bubbles: true, cancelable: true })); }, key);

test.describe('Switching tools with the Map (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const owner = { id: '', email: `toolmap.${TAG}@journey.test` };

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `tm${TAG}` })).id;
    await admin.from('projects').insert({ title: `Map ${TAG}`, creator_id: owner.id, status: 'production' });
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('creator_id', owner.id);
  });

  test('Caps+0 opens the Map, typing dims, Enter jumps to the tool', async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = await ctx.newPage();
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/studio?tab=production&view=schedule');
    await expect(page.locator('html[data-keys-bound]')).toBeAttached({ timeout: 30_000 });

    await capsKey(page, 'CapsLock');
    await expect(page.locator('[data-taskbar]')).toHaveAttribute('data-island', 'caps', { timeout: 10_000 });
    await capsKey(page, '0');
    const map = page.locator('[data-tool-map]');
    await expect(map).toBeVisible({ timeout: 15_000 });
    // Standing in Schedule: its cell is lit.
    await expect(map.locator('[data-place="schedule"]')).toHaveAttribute('data-lit', 'true');
    // The whole sheet is on screen — no column guillotined at either edge.
    const box = await map.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(1400);
    // Every Production tool has a cell.
    await expect(map.locator('[data-place="money"]')).toBeVisible();
    await expect(map.locator('[data-place="breakdown"]')).toBeVisible();

    // Type to dim: Money stays lit, Schedule dims in place (nothing moves).
    await page.keyboard.type('money');
    await expect(map.locator('[data-place="schedule"]')).toHaveAttribute('data-dim', 'true');
    await expect(map.locator('[data-place="money"]')).not.toHaveAttribute('data-dim', 'true');

    // Clicking the named tool goes there and closes the Map.
    await map.locator('[data-place="money"]').click();
    await expect(map).toBeHidden();
    await expect(page).toHaveURL(/tab=production&view=money/, { timeout: 15_000 });

    // The bounce: reopen and Enter returns to Schedule, the previous place.
    await capsKey(page, '0');
    await expect(map).toBeVisible({ timeout: 15_000 });
    await expect(map.locator('[data-place="schedule"]')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/view=schedule/, { timeout: 15_000 });

    // A press outside puts the Map away; it does not float on as a remnant. (Caps 0 is the Map; Caps W is Write.)
    await capsKey(page, '0');
    await expect(map).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await expect(map).toBeHidden();

    // Loadout: pin the focused place, save current+focused as a duet,
    // and the duet opens both panes in split.
    await capsKey(page, '0');
    await expect(map).toBeVisible({ timeout: 15_000 });
    await map.locator('[data-place="money"]').hover();
    await map.getByRole('button', { name: 'Pin focused' }).click();
    await expect(map.locator('[data-pin="money"]')).toBeVisible();
    await map.getByRole('button', { name: 'Save duet' }).click();
    await expect(map.locator('[data-duet="schedule+money"]')).toBeVisible();
    await map.locator('[data-duet="schedule+money"]').click();
    await expect(page).toHaveURL(/\/split/, { timeout: 15_000 });

    // Caps Lock keys switched off in Settings means off: W does nothing.
    await page.goto('/studio?tab=production&view=schedule');
    await page.evaluate(() => localStorage.setItem('mc_island_states', JSON.stringify({ caps: false })));
    await page.reload();
    await expect(page.locator('html[data-keys-bound]')).toBeAttached({ timeout: 30_000 });
    await capsKey(page, 'CapsLock');
    await capsKey(page, 'W');
    await expect(page.locator('[data-tool-map]')).toBeHidden();
    await page.evaluate(() => localStorage.removeItem('mc_island_states'));
  });
});
