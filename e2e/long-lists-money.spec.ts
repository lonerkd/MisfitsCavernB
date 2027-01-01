import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Money keeps a long budget short: past a dozen lines the by-account table and the editable lines each scroll in a window
// (Peter, 2026-12-28). Locations' world warnings do the same past four. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Long lists in Money (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('80 budget lines scroll inside windows and stay reachable', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'longmoney' });
    const project = await stack.createProject(sam, { title: `Money ${stack.tag}`, status: 'pre-production' });
    const seeded = await stack.admin.from('budget_items').insert(Array.from({ length: 40 }, (_, i) => ({ project_id: project.id, category: `Line ${i + 1}`, description: 'Item', amount: 100 + i, above_the_line: i < 10, created_by: sam.id })));
    expect(seeded.error).toBeNull();
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/studio?project=${project.id}&tab=production&view=money`);
    await expect(page.getByLabel('All budget lines', { exact: true })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByLabel('All budget lines by group')).toBeVisible();
    await page.getByText('Budget by account').click();
    await expect(page.getByLabel('All accounts', { exact: true })).toBeVisible();
    // The last line is reachable by scrolling its window.
    await page.getByLabel('All budget lines', { exact: true }).evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await expect(page.getByText('Line 40', { exact: true }).first()).toBeVisible();
  });

  test('a line at the bottom of its window can be changed, posted, deleted and added on a phone', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'editmoney' });
    const project = await stack.createProject(sam, { title: `Edit ${stack.tag}`, status: 'pre-production' });
    const seeded = await stack.admin.from('budget_items').insert(Array.from({ length: 40 }, (_, i) => ({ project_id: project.id, category: `Line ${i + 1}`, description: 'Item', amount: 100 + i, above_the_line: false, created_by: sam.id })));
    expect(seeded.error).toBeNull();
    await signInAs(page, sam);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/studio?project=${project.id}&tab=production&view=money`);
    const win = page.getByLabel('All budget lines', { exact: true });
    await expect(win).toBeVisible({ timeout: 60_000 });
    await win.evaluate((e) => { e.scrollTop = e.scrollHeight; });
    // Change it: the switch at the foot of the window writes and keeps its place.
    const sw = page.getByRole('switch', { name: 'Line 40 is above the line' });
    await sw.scrollIntoViewIfNeeded();
    await sw.click();
    await expect(sw).toBeChecked();
    await expect.poll(async () => (await stack.admin.from('budget_items').select('above_the_line').eq('project_id', project.id).eq('category', 'Line 40').single()).data?.above_the_line).toBe(true);
    // Post it to Jobs.
    await page.getByRole('button', { name: 'Post Line 40 as a job' }).click();
    await expect(page.getByRole('button', { name: 'Line 40 is already on the Jobs board' })).toBeVisible({ timeout: 20_000 });
    // Delete it.
    await page.getByRole('button', { name: 'Delete Line 40' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: /confirm/i }).click();
    await expect(page.getByText('Line 40', { exact: true })).toHaveCount(0);
    await expect.poll(async () => (await stack.admin.from('budget_items').select('id').eq('project_id', project.id).eq('category', 'Line 40')).data?.length).toBe(0);
    // Add one: the focused field sits inside the phone's viewport.
    const cat = page.locator('#budget-line-category');
    await cat.scrollIntoViewIfNeeded();
    await cat.fill('Line 41');
    await page.locator('#budget-line-amount').fill('500');
    const box = await page.locator('#budget-line-amount').boundingBox();
    expect(box && box.y >= 0 && box.y + box.height <= 844).toBe(true);
    await page.getByRole('button', { name: 'Add line' }).click();
    await win.evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await expect(page.getByText('Line 41', { exact: true }).first()).toBeVisible();
  });
});
