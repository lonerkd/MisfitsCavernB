import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 4.9: a short list of script elements can print bold or italic in the PDF, chosen per script on the Title Page and saved with it.
// Opt-in: E2E_LOCAL_STACK=1.
test.describe('Element styles on the Title Page (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the writer makes scene headings bold, it is saved with the script, and it is there after a reload', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'elstyle' });
    const project = await stack.createProject(owner, { title: `Styles ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Pier', content: 'INT. PIER - DAY\n\nMaya waits.\n', project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    const open = async () => {
      await page.goto(`/editor?view=write&script=${script}`);
      await page.getByRole('button', { name: /^Script: / }).click({ timeout: 30_000 });
      await page.getByRole('menuitem', { name: /Title page/ }).click();
      await expect(page.getByText('How these print in the PDF')).toBeVisible();
    };
    await open();
    await page.getByLabel('Scene heading').selectOption('bold');
    await expect(page.getByLabel('Scene heading')).toHaveValue('bold');
    await page.getByLabel('Transition').selectOption('italic');
    if (process.env.SHOTS) await page.getByRole('group', { name: /How these print/ }).screenshot({ path: `${process.env.SHOTS}/element-styles.png` });
    await expect.poll(async () => JSON.stringify((await stack.admin.from('script_metadata').select('title_page').eq('script_id', script).maybeSingle()).data?.title_page ?? {}), { timeout: 20_000 })
      .toContain('slug=bold;transition=italic');
    await open();
    await expect(page.getByLabel('Scene heading')).toHaveValue('bold');
    await expect(page.getByLabel('Transition')).toHaveValue('italic');
    await expect(page.getByLabel('Character name')).toHaveValue('normal');
  });
});
