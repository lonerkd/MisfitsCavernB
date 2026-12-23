import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.7: snippet expansion. Sam gives a stash snippet a trigger in the Script panel, types `;cold` in the script and
// presses Tab: the snippet takes its place, and Ctrl+Z takes it back. A word without the semicolon still moves to the next
// element. Opt-in: E2E_LOCAL_STACK=1. Screenshots go where SHOTS points (unset: none).
test.describe('Snippet expansion in the editor (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Sam names a trigger and expands it with Tab', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'snippet' });
    const project = await stack.createProject(owner, { title: `Snippets ${stack.tag}`, status: 'pre-production' });
    const start = 'INT. KITCHEN - DAY\n\nMaya waits.\n\n';
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: start, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    const item = (await stack.insert('script_stash', { script_id: script, text: 'EXT. HARBOUR - NIGHT', created_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(start, { timeout: 30_000 });

    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: /The Stash/ }).first().click();
    await page.getByRole('button', { name: 'Give this snippet a trigger' }).click();
    await page.getByRole('textbox', { name: 'Trigger word for this snippet' }).fill('Cold');
    await page.getByRole('button', { name: 'Save trigger' }).click();
    await expect(page.getByRole('button', { name: 'Trigger ;cold: change it' })).toBeVisible();
    await expect.poll(async () => (await stack.admin.from('script_stash').select('trigger').eq('id', item).single()).data?.trigger, { timeout: 15_000 }).toBe('cold');
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/snippets-panel.png` });

    await editor.focus();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(';cold');
    await page.keyboard.press('Tab');
    await expect(editor).toHaveValue(`${start}EXT. HARBOUR - NIGHT`);
    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', script).single()).data?.content, { timeout: 30_000 }).toBe(`${start}EXT. HARBOUR - NIGHT`);

    await page.keyboard.press('Control+z');
    await expect(editor).toHaveValue(`${start};cold`);

    // Typing `;` lists the triggers; picking one with part of its word typed expands it too.
    await page.keyboard.press('Control+a');
    await page.keyboard.type(`${start};co`);
    await expect(page.getByRole('listbox', { name: 'Suggestions' }).getByRole('option', { name: ';cold' })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(editor).toHaveValue(`${start}EXT. HARBOUR - NIGHT`);

    // The Revisions header keeps its whole name: its buttons move under it, they do not squeeze it.
    const clipped = await page.getByRole('button', { name: 'Revisions', exact: true }).getByText('Revisions').evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(clipped).toBe(false);
  });
});
