import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';
import { chooseProject } from './support/project';

// A structure template applied from the Outline view (BACKLOG 3.26): the choice and the
// scenes it adds survive a reload, and applying again adds nothing. Opt-in: E2E_LOCAL_STACK=1.
const BASE = 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n';

test.describe('Story structure from the outline (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let me: QaUser;
  let projectId = '';
  let scriptId = '';

  test.beforeAll(async ({ stack }) => {
    me = await stack.createUser({ label: 'structure' });
    projectId = (await stack.createProject(me, { title: `Structure ${stack.tag}` })).id;
    scriptId = (await stack.insert('scripts', { title: 'Keeper', content: BASE, project_id: projectId, created_by: me.id, last_edited_by: me.id })).id;
  });

  test('the beats added to the script are still there after a reload', async ({ page, stack }) => {
    test.setTimeout(150_000);
    await stack.signIn(page, me);
    await page.goto('/studio');
    await chooseProject(page, projectId);

    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    const picker = page.getByRole('combobox', { name: 'Story structure' });
    const add = page.getByRole('button', { name: 'Add beats as scenes' });
    const openOutline = async () => {
      await page.goto(`/editor?view=write&script=${scriptId}`);
      await expect(script).toHaveValue(/INT\. KITCHEN/, { timeout: 30_000 });
      await page.getByRole('tab', { name: 'Outline' }).first().click();
    };

    await openOutline();
    await picker.selectOption('seven-point');
    await expect(page.getByText(/\d+\/7 beats covered/)).toBeVisible();
    await add.click();
    await page.getByRole('tab', { name: 'Write', exact: true }).first().click();
    await expect(script).toHaveValue(/INT\. TBD - DAY/);
    const added = await script.inputValue();
    expect(added.startsWith(BASE.trimEnd())).toBe(true);

    // Saved to the database, not only held in the tab.
    await expect.poll(async () => {
      const { data } = await stack.admin.from('scripts').select('content').eq('id', scriptId).single();
      return ((data as { content: string } | null)?.content.match(/INT\. TBD - DAY/g) ?? []).length;
    }, { timeout: 30_000 }).toBe(added.match(/INT\. TBD - DAY/g)!.length);

    await openOutline();
    await expect(picker).toHaveValue('seven-point', { timeout: 15_000 });
    await add.click();
    await expect(page.getByText('Every beat of this skeleton is already in the script.')).toBeVisible();
    await page.getByRole('tab', { name: 'Write', exact: true }).first().click();
    await expect(script).toHaveValue(added);
  });
});
