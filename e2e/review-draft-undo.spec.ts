import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.60: a review draft deleted from the Share tab comes back with Ctrl Z as it was: the same row, number and words (not the
// script's words as they are now). Opt-in: E2E_LOCAL_STACK=1.
test.describe('Undo of deleting a review draft (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('delete the draft, change the script, Ctrl Z: the draft is back with its old words', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const admin = stack.admin;
    const owner = await stack.createUser({ label: 'draftundo' });
    const project = await stack.createProject(owner, { title: `Draft undo ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: 'INT. KITCHEN - DAY\n\nFirst words.\n', project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    const draft = (await admin.from('item_versions').insert({ project_id: project.id, script_id: script, label: 'Round 1', created_by: owner.id }).select('id, number, snapshot').single()).data!;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto('/studio?tab=share');
    const picker = page.getByLabel('Active project');
    await picker.waitFor();
    if ((await picker.inputValue()) !== project.id) await picker.selectOption(project.id);

    await page.getByRole('button', { name: `Delete draft of version ${draft.number}` }).click();
    await expect(page.getByText(/Ctrl\/⌘ Z brings it back as it was/)).toBeVisible();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect.poll(async () => (await admin.from('item_versions').select('id').eq('id', draft.id)).data!.length, { timeout: 15_000 }).toBe(0);
    await admin.from('scripts').update({ content: 'INT. KITCHEN - DAY\n\nSecond words.\n' }).eq('id', script);

    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    await expect(page.getByText(/^Undone: Deleted the draft of version/)).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => (await admin.from('item_versions').select('id').eq('id', draft.id)).data!.length, { timeout: 15_000 }).toBe(1);
    const back = (await admin.from('item_versions').select('number, snapshot').eq('id', draft.id).single()).data!;
    expect(back).toEqual({ number: draft.number, snapshot: 'INT. KITCHEN - DAY\n\nFirst words.\n' });
    await expect(page.getByRole('button', { name: `Delete draft of version ${draft.number}` })).toBeVisible();
  });
});
