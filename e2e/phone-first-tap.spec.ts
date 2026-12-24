import { devices } from '@playwright/test';
import { test, expect, stackEnabled, signInAs } from './support/stack';

// A field has focus, so the bottom bar has stepped aside. The button sits where the bar returns to. The press takes the
// focus off the field, and the bar must wait for the finger to lift, or it takes the release and the tap does nothing.
test('on a phone, the first tap on a button at the foot of the screen lands while a field has focus', async ({ browser, stack }) => {
  test.skip(!stackEnabled);
  const email = `tap.${Date.now()}@journey.test`, password = crypto.randomUUID();
  await stack.createUser({ email, password, username: `tap${Date.now()}` });
  const { viewport, userAgent, hasTouch, isMobile, deviceScaleFactor } = devices['iPhone 13'];
  const page = await (await browser.newContext({ viewport, userAgent, hasTouch, isMobile, deviceScaleFactor })).newPage();
  await signInAs(page, { email, password });
  await page.goto('/portfolio/manage');
  await page.getByRole('button', { name: /new project|add project/i }).first().tap();
  await page.locator('input').first().tap();
  await page.locator('input').first().fill('One tap');
  const button = page.getByRole('button', { name: 'Add project' }).last();
  await button.evaluate((b) => window.scrollBy(0, b.getBoundingClientRect().bottom - (window.innerHeight - 12)));
  const box = (await button.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole('button', { name: 'Delete One tap' })).toBeVisible();
});
