import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 3.64: two devices on one project's meal plans. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Meal plans from two devices (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a save from a stale screen does not overwrite, and says so', async ({ browser, stack }) => {
    test.setTimeout(200_000);
    const owner = await stack.createUser({ label: 'meals2' });
    const project = await stack.createProject(owner, { title: `Two devices ${stack.tag}`, status: 'pre-production' });
    await stack.admin.from('projects').update({ settings: { unlockAllTools: true } }).eq('id', project.id);
    const content = 'INT. HARBOR - DAY\n\nMAYA waits.\n';
    const script = (await stack.insert('scripts', { title: 'Harbor', content, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.admin.from('scenes').insert({ project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'INT. HARBOR - DAY', heading: 'INT. HARBOR - DAY', shoot_day: 1 });
    await stack.admin.from('shoot_days').update({ shoot_date: '2026-11-03' }).eq('project_id', project.id);

    const open = async () => {
      const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
      const page = await context.newPage();
      await signInAs(page, owner);
      await page.goto('/studio?tab=production&view=catering');
      await chooseProject(page, project.id);
      await page.getByRole('button', { name: 'Plan meal' }).click({ timeout: 30_000 });
      return { context, page };
    };
    const a = await open();
    const b = await open();
    const vendor = async () => ((await stack.admin.from('projects').select('settings').eq('id', project.id).single()).data?.settings as { catering?: Record<string, { vendor: string }> })?.catering?.['1']?.vendor;

    await a.page.getByLabel('Vendor').fill('First Kitchen');
    await a.page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect.poll(vendor, { timeout: 20_000 }).toBe('First Kitchen');

    await b.page.getByLabel('Vendor').fill('Second Kitchen');
    await b.page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(b.page.getByText('changed on another device')).toBeVisible();
    expect(await vendor()).toBe('First Kitchen');
    // The words typed are kept, and saving again is a deliberate overwrite.
    await expect(b.page.getByLabel('Vendor')).toHaveValue('Second Kitchen');
    await b.page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect.poll(vendor, { timeout: 20_000 }).toBe('Second Kitchen');
    await a.context.close();
    await b.context.close();
  });
});
