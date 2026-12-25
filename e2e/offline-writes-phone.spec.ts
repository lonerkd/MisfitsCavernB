import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.13: an ordinary table write (not the script editor's own queue) made on a phone with no signal is held on
// the device, the island says so, and it reaches the server once when the signal is back. Opt-in: E2E_LOCAL_STACK=1.
test.describe('A change made offline on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('is held, said, and sent once on reconnect', async ({ page, context, stack }) => {
    test.setTimeout(180_000);
    const sam = await stack.createUser({ label: 'offwrite' });
    const project = await stack.createProject(sam, { title: `Offline ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Pier', content: 'INT. DOCK OFFICE - NIGHT\n\nMaya counts the tickets.\n', project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto('/studio?tab=production&view=locations');
    await chooseProject(page, project.id);
    const field = page.getByPlaceholder(/A location the script doesn/);
    await expect(field).toBeVisible({ timeout: 40_000 });
    await page.waitForLoadState('networkidle');

    const rows = async () => (await stack.admin.from('project_locations').select('name').eq('project_id', project.id).eq('name', 'BOAT SHED')).data?.length;
    await context.setOffline(true);
    await field.fill('BOAT SHED');
    await field.press('Enter');
    // The new place opens with the page intact: a part that cannot be fetched says so where it would be.
    await expect(field).toHaveValue('', { timeout: 15_000 });
    await expect(page.getByText('The address search could not load.')).toBeVisible();
    await field.blur(); // the phone's island steps aside while a field has the keyboard
    await expect(page.getByText(/saved on this device/).first()).toBeVisible({ timeout: 15_000 });
    expect(await rows()).toBe(0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/offline-write-held.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

    await context.setOffline(false);
    await expect.poll(rows, { timeout: 45_000 }).toBe(1);
    await expect(page.getByText(/made offline (was|were) saved/)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('The address search could not load.')).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: /^BOAT SHED/ })).toHaveCount(1);
  });
});
