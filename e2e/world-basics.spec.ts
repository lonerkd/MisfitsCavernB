import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.11: the world's plain-text basics (time period, technology, magic, currency, culture; no weather or season).
// The owner writes one, leaves the field, and it is on the project's settings after a reload. Opt-in: E2E_LOCAL_STACK=1.
test.describe('World basics (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the owner writes a basic, it is saved, and it is there after a reload', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'worldbasics' });
    const project = await stack.createProject(sam, { title: `Basics ${stack.tag}`, status: 'pre-production' });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/studio?tab=story&view=world');
    await chooseProject(page, project.id);
    const basics = page.getByRole('region', { name: 'The basics' });
    await expect(basics).toBeVisible({ timeout: 30_000 });
    await expect(basics.getByLabel('Time period')).toBeVisible();
    await expect(page.getByLabel(/weather|season/i)).toHaveCount(0);
    await basics.getByLabel('Time period').fill('A few years after the flood');
    await basics.getByLabel('Magic system').fill('Costs a memory');
    await basics.getByLabel('Magic system').blur();
    await expect.poll(async () => JSON.stringify((await stack.admin.from('projects').select('settings').eq('id', project.id).single()).data?.settings ?? {}), { timeout: 20_000 })
      .toContain('Costs a memory');
    if (process.env.SHOTS) await basics.screenshot({ path: `${process.env.SHOTS}/world-basics.png` });
    await page.reload();
    await expect(page.getByRole('region', { name: 'The basics' }).getByLabel('Time period')).toHaveValue('A few years after the flood', { timeout: 30_000 });
  });
});
