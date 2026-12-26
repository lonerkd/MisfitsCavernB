import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.12: a clash inside one line. The branch and the original changed different words of the same action line, so
// the merge marks the changed words and offers "Combine the words", which keeps both edits. Opt-in: E2E_LOCAL_STACK=1.
// Screenshots go where SHOTS points (unset: none).

const BASE = ['INT. KITCHEN - NIGHT', '', 'Maya pours hot coffee slowly.', ''].join('\n');

test.describe('Word-level merge clashes (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('two edits to different words of one line combine into one line', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const owner = await stack.createUser({ label: 'mergewords' });
    const project = await stack.createProject(owner, { title: `Merge words ${stack.tag}` });
    const MINE = BASE.replace('hot', 'cold');
    const THEIRS = BASE.replace('slowly', 'at dawn');
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: MINE, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.insert('scripts', { title: 'Kitchen (branch 1)', content: THEIRS, project_id: project.id, created_by: owner.id, last_edited_by: owner.id, branch_of: script, branch_base: BASE });

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(MINE, { timeout: 30_000 });
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    const branches = page.getByRole('group', { name: 'Branches' });
    await branches.getByRole('button', { name: 'Merge Kitchen (branch 1) into this script' }).click();
    const dialog = page.getByRole('dialog', { name: /Merge “Kitchen \(branch 1\)” into this script/ });
    await expect(dialog.getByText(/Both changed this/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Merge' })).toBeDisabled();
    if (process.env.SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.SHOTS}/merge-words-1400.png` }); }
    await dialog.getByRole('radio', { name: 'Combine the words' }).click();
    await dialog.getByRole('button', { name: 'Merge' }).click();
    await expect(dialog).toBeHidden();
    const MERGED = BASE.replace('hot', 'cold').replace('slowly', 'at dawn');
    await expect(editor).toHaveValue(MERGED);
    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', script).single()).data?.content, { timeout: 30_000 }).toBe(MERGED);
  });

  test('on a phone the merge dialog stacks the two sides and stays inside the screen', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const owner = await stack.createUser({ label: 'mergewordsphone' });
    const project = await stack.createProject(owner, { title: `Merge words phone ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: BASE.replace('hot', 'cold'), project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.insert('scripts', { title: 'Kitchen (branch 1)', content: BASE.replace('slowly', 'at dawn'), project_id: project.id, created_by: owner.id, last_edited_by: owner.id, branch_of: script, branch_base: BASE });
    await signInAs(page, owner);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/editor?view=write&script=${script}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(BASE.replace('hot', 'cold'), { timeout: 30_000 });
    await page.getByRole('button', { name: /^Tools:/ }).click();
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    const merge = page.getByRole('group', { name: 'Branches' }).getByRole('button', { name: 'Merge Kitchen (branch 1) into this script' });
    await merge.scrollIntoViewIfNeeded();
    await merge.click();
    const dialog = page.getByRole('dialog', { name: /Merge “Kitchen \(branch 1\)” into this script/ });
    await expect(dialog.getByRole('radio', { name: 'Combine the words' })).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    // Nothing inside the dialog pokes out of it sideways.
    const overflow = await dialog.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    if (process.env.SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.SHOTS}/merge-words-390.png` }); }
    // The Merge button is reachable: nothing floating over the sheet covers it.
    // Nothing from the page (the floating scene bar, its round button) paints over the sheet: the point at the middle of
    // Merge belongs to the dialog itself.
    const covered = await dialog.getByRole('button', { name: 'Merge' }).evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !el.contains(top);
    });
    expect(covered).toBe(false);
    await dialog.getByRole('radio', { name: 'Combine the words' }).click();
    await dialog.getByRole('button', { name: 'Merge' }).click({ timeout: 10_000 });
    await expect(dialog).toBeHidden();
  });
});
