import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.11: a project with no script yet can still add its first location by hand. Opt-in: E2E_LOCAL_STACK=1.
test.describe('The first location of a project with no script (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('is added from the empty state and kept', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const sam = await stack.createUser({ label: 'firstplace' });
    const project = await stack.createProject(sam, { title: `First place ${stack.tag}`, status: 'pre-production' });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto('/studio?tab=production&view=locations');
    await chooseProject(page, project.id);
    await expect(page.getByText('No locations yet')).toBeVisible({ timeout: 40_000 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/first-place-empty.png` });

    const field = page.getByRole('textbox', { name: 'New location name' });
    await field.fill('BOAT SHED');
    await field.press('Enter');
    await expect(page.getByRole('button', { name: /^BOAT SHED/ })).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => (await stack.admin.from('project_locations').select('name').eq('project_id', project.id)).data?.map((r) => r.name)).toEqual(['BOAT SHED']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.reload();
    await expect(page.getByRole('button', { name: /^BOAT SHED/ })).toBeVisible({ timeout: 40_000 });
  });
});
