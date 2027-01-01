import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// 4.7: the compare panel says who speaks (share of the dialogue lines, before and after), and the search acts on the editor's
// selection or caret line (case, duplicate, wrap in parentheses, make a note). Opt-in: E2E_LOCAL_STACK=1.
const V1 = ['INT. KITCHEN - NIGHT', '', 'MAYA', 'Good morning.', 'Is it?', '', 'BEN', 'Hello.', ''].join('\n');
const V2 = ['INT. KITCHEN - NIGHT', '', 'MAYA', 'Good evening.', '', 'BEN', 'Hello.', 'Hello again.', 'And again.', ''].join('\n');

test.describe('Editor power editing (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('compare says who speaks, and the search wraps the caret line in a note', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const owner = await stack.createUser({ label: 'power' });
    const project = await stack.createProject(owner, { title: `Power ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: V1, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(V1, { timeout: 30_000 });
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'Lock Current' }).click();
    await expect.poll(async () => (await stack.admin.from('script_revisions').select('id').eq('script_id', script)).data?.length ?? 0, { timeout: 30_000 }).toBe(1);
    await editor.fill(V2);

    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare script versions' });
    const who = dialog.getByRole('region', { name: 'Who speaks' });
    await expect(who).toContainText('3 → 4 dialogue lines');
    await expect(who.getByRole('listitem').first()).toContainText('BEN');
    await expect(who).toContainText('33% → 75%');
    await page.screenshot({ path: 'test-results/editor-power-compare.png' });
    // On a phone the list wraps inside the sheet: nothing leaves the screen.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(who).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: 'test-results/editor-power-compare-phone.png' });
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.keyboard.press('Escape');

    // The search: put the caret on a line, open the search, make it a note.
    await editor.focus();
    const at = V2.indexOf('Good evening.') + 3;
    await editor.evaluate((el, pos) => { (el as HTMLTextAreaElement).setSelectionRange(pos as number, pos as number); }, at);
    await page.keyboard.press('Control+k');
    const box = page.getByPlaceholder('Search your work, people, jobs, pages…');
    await expect(box).toBeVisible();
    await box.fill('make this a note');
    await page.waitForTimeout(800); await page.screenshot({ path: 'test-results/editor-power-search.png' });
    await expect(page.getByText('Make this a note', { exact: true })).toBeVisible();
    await page.screenshot({ path: 'test-results/editor-power-search.png' });
    await page.keyboard.press('Enter');
    await expect(editor).toHaveValue(V2.replace('Good evening.', '[[Good evening.]]'));
  });
});

test.describe('Review into a branch (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('two revisions, neither the draft: the review is kept as a branch that opens', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const owner = await stack.createUser({ label: 'branchrev' });
    const project = await stack.createProject(owner, { title: `Branch ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: V1, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(V1, { timeout: 30_000 });
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'Lock Current' }).click();
    await expect.poll(async () => (await stack.admin.from('script_revisions').select('id').eq('script_id', script)).data?.length ?? 0, { timeout: 30_000 }).toBe(1);
    await editor.fill(V2);
    await page.getByRole('button', { name: 'Lock Current' }).click();
    await expect.poll(async () => (await stack.admin.from('script_revisions').select('id').eq('script_id', script)).data?.length ?? 0, { timeout: 30_000 }).toBe(2);

    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare script versions' });
    await dialog.getByLabel('Version A').selectOption({ index: 2 });
    await dialog.getByLabel('Version B').selectOption({ index: 1 });
    await dialog.getByRole('button', { name: 'Review into a branch…' }).click();
    const review = page.getByRole('dialog', { name: /as a new branch$/ });
    await page.screenshot({ path: 'test-results/review-branch.png' });
    await review.getByRole('button', { name: 'Take every change' }).click();
    await review.getByRole('button', { name: /^Branch with \d+ changes?$/ }).click();
    await expect.poll(async () => (await stack.admin.from('scripts').select('id, content').eq('branch_of', script)).data?.length ?? 0, { timeout: 30_000 }).toBe(1);
    const branch = (await stack.admin.from('scripts').select('content').eq('branch_of', script)).data![0];
    expect(branch.content).toContain('Good evening.');
    // The branch is a new script, and it is what the editor now shows.
    await expect(editor).toHaveValue(branch.content as string, { timeout: 30_000 });
  });
});
