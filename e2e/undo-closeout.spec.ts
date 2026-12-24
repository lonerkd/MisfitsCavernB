import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.60, the last two: a day's meal plan comes back with Ctrl Z; a capture that has not been sent asks before it is
// thrown away (it exists only on the phone, so there is nothing to bring it back from). Opt-in: E2E_LOCAL_STACK=1.
test.describe('Undo close-out (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('remove a meal plan, then Ctrl Z', async ({ page, stack }) => {
    const sam = await stack.createUser({ label: 'undomeal' });
    const plan = { headcount: 12, mealTime: '12:30', dietary: 'two vegan', vendor: 'Dockside', notes: '', status: 'planned' };
    const project = await stack.createProject(sam, { title: `Meals ${stack.tag}`, status: 'production', settings: { catering: { '1': plan } } });
    await stack.insert('shoot_days', { project_id: project.id, day_number: 1, shoot_date: '2027-01-12' });
    await stack.insert('scripts', { title: 'Pier', content: 'INT. PIER - DAY\n\nGulls.\n', project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.goto(`/studio?project=${project.id}&tab=production&view=catering`);
    const catering = async () => (await stack.admin.from('projects').select('settings').eq('id', project.id).single()).data?.settings?.catering;

    await page.getByRole('button', { name: 'Remove meal plan' }).click({ timeout: 60_000 });
    await expect.poll(catering).toEqual({});
    await expect(page.getByRole('button', { name: 'Remove meal plan' })).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect.poll(catering).toEqual({ '1': plan });
    await expect(page.getByRole('button', { name: 'Remove meal plan' })).toBeVisible();
  });

  test('discarding an unsent capture asks first', async ({ browser, stack }) => {
    test.setTimeout(150_000);
    const sam = await stack.createUser({ label: 'undocapture' });
    const project = await stack.createProject(sam, { title: `Pocket ${stack.tag}` });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await signInAs(page, sam);
    await page.goto(`/studio?project=${project.id}&tab=library`);
    await page.locator('nav.mc-dock').getByRole('button', { name: /Capture/ }).tap({ timeout: 60_000 });
    const sheet = page.getByRole('dialog', { name: 'Capture' });
    await sheet.getByRole('button', { name: 'Note', exact: true }).tap();
    // No connection to the library: the capture stays on the phone.
    await page.route('**/rest/v1/media*', (r) => r.abort('internetdisconnected'));
    await sheet.getByRole('textbox', { name: 'Note', exact: true }).fill('The dock floods at high tide');
    await sheet.getByRole('button', { name: 'Save note' }).tap();
    const discard = sheet.getByRole('button', { name: /^Discard:/ });
    await expect(discard).toBeVisible();

    await discard.tap();
    const ask = page.getByText('Discard this capture?');
    await expect(ask).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).tap();
    await expect(ask).toHaveCount(0);
    await expect(discard).toBeVisible();
    // The connection returns while the question is open: it is sent, and saying Discard says so instead of doing nothing quietly.
    await discard.tap();
    await expect(ask).toBeVisible();
    await page.unroute('**/rest/v1/media*');
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect.poll(async () => (await stack.admin.from('media').select('id').eq('project_id', project.id)).data?.length, { timeout: 20_000 }).toBe(1);
    await page.getByRole('button', { name: 'Discard', exact: true }).tap();
    await expect(page.getByText('It had already been sent, so it is in the library.')).toBeVisible();
    await expect(discard).toHaveCount(0);

    // One that really is unsent goes.
    await page.route('**/rest/v1/media*', (r) => r.abort('internetdisconnected'));
    await sheet.getByRole('button', { name: 'Note', exact: true }).tap();
    await sheet.getByRole('textbox', { name: 'Note', exact: true }).fill('Second thought');
    await sheet.getByRole('button', { name: 'Save note' }).tap();
    await discard.tap();
    await page.getByRole('button', { name: 'Discard', exact: true }).tap();
    await expect(discard).toHaveCount(0);
    await context.close();
  });
});
