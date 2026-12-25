import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.12: branches. Sam branches a script from the editor's Script panel, the branch opens, Sam rewrites a line in
// it; back on the original Sam rewrites the same line differently and changes another, then merges the branch in: the
// clash must be picked before Merge, and the merged words land on screen and are saved. Then the branch brings in the
// original's changes and nothing clashes. Opt-in: E2E_LOCAL_STACK=1. Screenshots go where SHOTS points (unset: none).

const BASE = [
  'INT. KITCHEN - NIGHT', '', 'Maya pours coffee.', '', 'MAYA', 'Good morning.', '',
  'EXT. PIER - DAY', '', 'Boats rock against the posts.', '',
].join('\n');

test.describe('Script branches in the editor (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Sam branches, both sides change, and the merge asks about the clash', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const owner = await stack.createUser({ label: 'branches' });
    const project = await stack.createProject(owner, { title: `Branches ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: BASE, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(BASE, { timeout: 30_000 });

    // Branch it: a new script row, linked to its source, opens in the editor.
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    // Pressed before the branch list has been read, the app only says "try again in a moment" and makes nothing.
    await expect(page.getByText('No branches.')).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Branch this script' }).click();
    await expect.poll(async () => (await stack.admin.from('scripts').select('id').eq('branch_of', script)).data?.length ?? 0, { timeout: 30_000 }).toBe(1);
    const branch = (await stack.admin.from('scripts').select('id, title, branch_base').eq('branch_of', script).single()).data!;
    expect(branch.branch_base).toBe(BASE);
    expect(branch.title).toBe('Kitchen (branch 1)');
    await expect(page.getByText('A branch of')).toBeVisible({ timeout: 30_000 });
    if (process.env.SHOTS) await page.getByRole('group', { name: 'Branches' }).screenshot({ path: `${process.env.SHOTS}/branches-panel.png` });

    // In the branch: rewrite Maya's line.
    const BRANCHED = BASE.replace('Good morning.', 'Morning, Ben.');
    await editor.fill(BRANCHED);
    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', branch.id).single()).data?.content, { timeout: 30_000 }).toBe(BRANCHED);

    // Back on the original: rewrite the same line differently, and change the pier.
    const branches = page.getByRole('group', { name: 'Branches' });
    await branches.getByRole('button', { name: 'Kitchen', exact: true }).click();
    await expect(editor).toHaveValue(BASE, { timeout: 30_000 });
    const MINE = BASE.replace('Good morning.', 'Good evening.').replace('Boats rock', 'Small boats rock');
    await editor.fill(MINE);
    await expect(editor).toHaveValue(MINE);
    // Saved before merging: on a cold server the original's first sync could still land after the edit and put the old
    // words back on screen, and the merge would then read them as "mine" (seen twice in a row on a fresh build).
    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', script).single()).data?.content, { timeout: 30_000 }).toBe(MINE);
    await expect(editor).toHaveValue(MINE);

    await branches.getByRole('button', { name: 'Merge Kitchen (branch 1) into this script' }).click();
    const dialog = page.getByRole('dialog', { name: /Merge “Kitchen \(branch 1\)” into this script/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Both changed this/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Merge' })).toBeDisabled();
    if (process.env.SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.SHOTS}/branches-merge-1400.png` }); }
    await dialog.getByRole('radio', { name: 'Take theirs' }).click();
    await dialog.getByRole('button', { name: 'Merge' }).click();
    await expect(dialog).toBeHidden();
    await expect(branches.getByRole('button', { name: 'Undo merge of “Kitchen (branch 1)”' })).toBeVisible();

    const MERGED = MINE.replace('Good evening.', 'Morning, Ben.');
    await expect(editor).toHaveValue(MERGED);
    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', script).single()).data?.content, { timeout: 30_000 }).toBe(MERGED);
    await expect.poll(async () => (await stack.admin.from('scripts').select('branch_base').eq('id', branch.id).single()).data?.branch_base).toBe(BRANCHED);

    // The branch brings in the original's pier change: one change to take, no clash.
    await branches.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(editor).toHaveValue(BRANCHED, { timeout: 30_000 });
    await page.getByRole('button', { name: /Bring in its changes/ }).click();
    const pull = page.getByRole('dialog', { name: /Bring in changes from “Kitchen”/ });
    await expect(pull.getByText(/0\s*clashes to pick/)).toBeVisible();
    if (process.env.SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.SHOTS}/branches-pull-1400.png` }); }
    await pull.getByRole('button', { name: 'Merge' }).click();
    await expect(editor).toHaveValue(MERGED);
  });
});

test.describe('Script branches on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('Branch this script shows the branch, and its row on the script it came from, within the screen', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'branchphone' });
    const project = await stack.createProject(owner, { title: `Phone branches ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: BASE, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(BASE, { timeout: 30_000 });
    const openPanel = async () => {
      await page.getByRole('button', { name: /^Tools:/ }).click();
      await page.getByRole('tab', { name: 'Script', exact: true }).click();
    };
    await openPanel();
    const branches = page.getByRole('group', { name: 'Branches' });
    await expect(branches.getByText(/No branches\./)).toBeVisible({ timeout: 30_000 });
    await branches.getByRole('button', { name: 'Branch this script' }).click();

    // The branch opens and the panel says what it came from.
    await expect(branches.getByText('A branch of')).toBeVisible({ timeout: 30_000 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/branch-390-open.png` });
    // Back on the source: the branch has its own row, with Open and Merge on screen.
    await branches.getByRole('button', { name: 'Kitchen', exact: true }).click();
    await expect(branches.getByTitle('Kitchen (branch 1)')).toBeVisible({ timeout: 30_000 });
    const merge = branches.getByRole('button', { name: 'Merge Kitchen (branch 1) into this script' });
    for (const el of [branches.getByRole('button', { name: 'Open', exact: true }), merge]) {
      await el.scrollIntoViewIfNeeded();
      const box = (await el.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/branch-390-row.png` });
  });
});
