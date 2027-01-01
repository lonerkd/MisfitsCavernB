import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// The Studio's side rail closes, resizes and shrinks to icons, and remembers it on this device. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Studio side rail (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('closes, shrinks to icons with the keyboard, and keeps the choice after a reload', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'rail' });
    const project = await stack.createProject(sam, { title: `Rail ${stack.tag}`, status: 'pre-production' });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/studio?project=${project.id}&tab=production&view=cast`);
    await expect(page.getByRole('tab', { name: 'Prep' }).first()).toBeVisible({ timeout: 60_000 });
    const railWidth = async () => (await page.locator('aside').filter({ has: page.getByRole('tab', { name: 'Prep' }) }).first().boundingBox())?.width ?? 0;
    expect(await railWidth()).toBeGreaterThan(190);

    // Keyboard: Home shrinks to icons, End restores the full rail.
    const handle = page.getByRole('separator', { name: 'Resize the sidebar' });
    await handle.focus();
    await page.keyboard.press('Home');
    await expect.poll(railWidth).toBeLessThan(80);
    await expect(page.getByRole('tab', { name: 'Prep' }).first()).toBeVisible();
    await page.keyboard.press('End');
    await expect.poll(railWidth).toBeGreaterThan(190);

    // Close it; the choice survives a reload, and the arrow opens it again.
    await page.getByRole('button', { name: 'Close the sidebar' }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Open the sidebar' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('tab', { name: 'Prep' }).first()).toBeHidden();
    await page.getByRole('button', { name: 'Open the sidebar' }).click();
    await expect(page.getByRole('tab', { name: 'Prep' }).first()).toBeVisible();
  });

  test('dragging the edge resizes the rail, with a mouse and with a finger', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'raildrag' });
    const project = await stack.createProject(sam, { title: `Drag ${stack.tag}`, status: 'pre-production' });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/studio?project=${project.id}&tab=production&view=cast`);
    await expect(page.getByRole('tab', { name: 'Prep' }).first()).toBeVisible({ timeout: 60_000 });
    const railWidth = async () => (await page.locator('aside').filter({ has: page.getByRole('tab', { name: 'Prep' }) }).first().boundingBox())?.width ?? 0;
    const handle = page.getByRole('separator', { name: 'Resize the sidebar' });
    const centre = async () => { const b = (await handle.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + 200 }; };

    // Mouse: wider, then dragged narrow enough to snap to icons.
    let at = await centre();
    await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.mouse.move(at.x + 100, at.y, { steps: 6 }); await page.mouse.up();
    await expect.poll(railWidth).toBeGreaterThan(290);
    at = await centre();
    await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.mouse.move(at.x - 400, at.y, { steps: 8 }); await page.mouse.up();
    await expect.poll(railWidth).toBeLessThan(80);

    // Touch: the same edge, a finger (CDP touch events produce real touch pointer events).
    const cdp = await page.context().newCDPSession(page);
    at = await centre();
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at.y, id: 1 }] });
    await touch('touchStart', at.x);
    for (let i = 1; i <= 8; i++) await touch('touchMove', at.x + i * 20);
    await touch('touchEnd', at.x + 160);
    await expect.poll(railWidth).toBeGreaterThan(190);
  });
});
