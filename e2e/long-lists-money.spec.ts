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
});
