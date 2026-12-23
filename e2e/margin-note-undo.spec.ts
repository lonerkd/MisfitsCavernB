import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.60: a margin note removed from the script's margin comes back with Ctrl Z, with its place in the film graph (its link to
// its scene). Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. KITCHEN - NIGHT', '', 'MAYA', 'Still up.', '', 'EXT. PIER - DAY', '', 'BEN', 'Boats.', ''].join('\n');

test.describe('Undo of a removed margin note (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('click the margin dot, confirm, then Ctrl Z: the note and its scene link are back', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const admin = stack.admin;
    const owner = await stack.createUser({ label: 'noteundo' });
    const project = await stack.createProject(owner, { title: `Note undo ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: SCRIPT, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(SCRIPT, { timeout: 30_000 });
    await expect.poll(async () => (await admin.from('scenes').select('id').eq('script_id', script).is('removed_at', null)).data?.length ?? 0, { timeout: 30_000 }).toBe(2);

    await editor.click();
    await editor.press('Control+Home');
    for (let i = 0; i < 5; i++) await editor.press('ArrowDown');
    await page.getByTitle('Add margin note').dispatchEvent('click');
    await page.getByPlaceholder(/Routes to this line of the script/).fill('Check the tide table');
    await page.getByPlaceholder(/Routes to this line of the script/).press('Enter');

    const note = async () => (await admin.from('script_annotations').select('id').eq('script_id', script).eq('text', 'Check the tide table').maybeSingle()).data;
    await expect.poll(async () => !!(await note()), { timeout: 30_000 }).toBe(true);
    const noteId = (await note())!.id;
    await expect.poll(async () => (await admin.from('links').select('to_entity').eq('from_entity', noteId)).data?.length ?? 0, { timeout: 30_000 }).toBe(1);

    // Remove it by its dot in the margin; the confirm says Ctrl/⌘ Z brings it back.
    await page.getByTitle(/Check the tide table/).dispatchEvent('click');
    await expect(page.getByText(/Ctrl\/⌘ Z brings it back/)).toBeVisible();
    await page.getByRole('button', { name: /^Remove$|^Yes$|^OK$|^Confirm$|^Delete$/i }).first().click();
    await expect.poll(async () => !!(await note()), { timeout: 15_000 }).toBe(false);
    expect((await admin.from('links').select('id').eq('from_entity', noteId)).data).toEqual([]);

    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    await expect(page.getByText(/^Undone: Removed a margin note/)).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => !!(await note()), { timeout: 15_000 }).toBe(true);
    expect((await note())!.id).toBe(noteId);
    expect((await admin.from('links').select('to_entity').eq('from_entity', noteId)).data).toHaveLength(1);
    await expect(page.getByTitle(/Check the tide table/)).toBeVisible();
  });
});
