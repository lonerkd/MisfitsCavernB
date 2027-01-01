import { test, stackEnabled, signInAs } from './support/stack';
test('rail look', async ({ page, stack }) => {
  test.skip(!stackEnabled, 'x'); test.setTimeout(200_000);
  const sam = await stack.createUser({ label: 'raillook' });
  const p = await stack.createProject(sam, { title: `R ${stack.tag}`, status: 'pre-production' });
  await signInAs(page, sam);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/studio?project=${p.id}&tab=production&view=cast`);
  await page.getByRole('tab', { name: 'Prep' }).first().waitFor({ timeout: 60000 });
  await page.getByRole('tab', { name: 'Shoot' }).first().hover();
  await page.screenshot({ path: '/tmp/rail-full.png', clip: { x: 0, y: 0, width: 700, height: 500 } });
  await page.getByRole('separator', { name: 'Resize the sidebar' }).focus(); await page.keyboard.press('Home');
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/rail-icons.png', clip: { x: 0, y: 0, width: 700, height: 500 } });
  await page.getByRole('button', { name: 'Close the sidebar' }).click(); await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/rail-closed.png', clip: { x: 0, y: 0, width: 700, height: 500 } });
});
