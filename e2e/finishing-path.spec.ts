import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.52: the finishing path. The owner sets up the format's path on Post; a step says what stands in its way with a Go to where
// it is fixed, cannot be ticked until the work is real (a locked cut, the file attached), and ticks once it is; the project page's
// pipeline milestone names the next step. A colorist on the crew sees their part. Opt-in: E2E_LOCAL_STACK=1.
const SHOTS = process.env.E2E_SHOTS_DIR;

test.describe('The finishing path (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('set up the path, see what stands, lock the cut, tick the picture lock; the crew see their part', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'finish' });
    const jordan = await stack.createUser({ label: 'finishcrew' });
    const project = await stack.createProject(sam, { title: `Finish ${stack.tag}`, status: 'post-production' });
    await stack.admin.from('project_crew').insert({ project_id: project.id, user_id: jordan.id, craft: 'Colorist', status: 'confirmed' });
    await stack.insert('post_cuts', { project_id: project.id, title: 'Fine cut', url: 'https://example.com/fine', created_by: sam.id });

    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto(`/studio?project=${project.id}&tab=post&section=pipeline`);
    await page.getByRole('button', { name: 'Set up the path' }).click({ timeout: 40_000 });
    const lock = page.getByRole('listitem', { name: /^Lock the picture:/ });
    await expect(lock).toContainText('Lock a cut first', { timeout: 20_000 });
    const grade = page.getByRole('listitem', { name: /^Colour grade:/ });
    // A waiting step says what it waits on, in one line; its own work shows once those are done.
    await expect(grade).toContainText('Waits on Lock the picture, Finish the VFX shots');
    await expect(grade).not.toContainText('Attach the graded export');
    // Done is not reachable while the cut is not locked: the dial steps
    // to-do → in progress → in review and rests there, skipping the gated stop.
    const lockStatus = lock.getByRole('slider', { name: 'Status of Lock the picture' });
    await lockStatus.click();
    await expect(lockStatus).toHaveAttribute('aria-valuetext', 'In progress', { timeout: 20_000 });
    await lockStatus.click();
    await expect(lockStatus).toHaveAttribute('aria-valuetext', 'In review', { timeout: 20_000 });
    await lockStatus.press('ArrowRight');
    await expect(lockStatus).toHaveAttribute('aria-valuetext', 'In review');
    await expect(page.getByText('Earned ·').first()).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/finishing-path-owner.png`, fullPage: true });

    // Lock the cut on Cut review, then come back: the picture lock is ready and ticks.
    await page.getByRole('tab', { name: /Cut review/ }).click();
    await page.getByRole('button', { name: 'Lock cut Fine cut' }).click();
    await page.getByRole('button', { name: 'Lock', exact: true }).click();
    await expect(page.getByText('This cut is locked, so it takes no new notes.')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('tab', { name: /Finishing path/ }).click();
    await expect(page.getByRole('listitem', { name: 'Lock the picture: Ready to tick' })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('slider', { name: 'Status of Lock the picture' }).click(); // in review → done, now the cut is locked
    await expect(page.getByRole('listitem', { name: 'Lock the picture: Done' })).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => (await stack.admin.from('post_items').select('done_by').eq('project_id', project.id).eq('step_key', 'picture-lock').single()).data?.done_by).toBe(sam.id);

    // The grade's file goes on as a link; the step then needs nothing and ticks.
    await page.getByLabel('Link to the graded export').fill('https://example.com/graded.mov');
    await page.getByRole('button', { name: 'Attach the link to Colour grade' }).click();
    // The grade still follows the VFX step; this film has none, so the owner removes it and the grade is ready.
    await expect(page.getByRole('listitem', { name: 'Colour grade: Waiting' })).toContainText('Waits on Finish the VFX shots', { timeout: 20_000 });
    await page.getByRole('button', { name: 'Remove Finish the VFX shots' }).click();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByRole('listitem', { name: 'Colour grade: Ready to tick' })).toBeVisible({ timeout: 20_000 });

    // BACKLOG 3.60: taking the link off the step is taken back with Ctrl Z.
    const url = async () => (await stack.admin.from('post_items').select('asset_url').eq('project_id', project.id).eq('step_key', 'colour-grade').single()).data?.asset_url;
    await page.getByRole('button', { name: 'Take the file off Colour grade' }).click();
    await expect.poll(url).toBe(null);
    await expect(page.locator('[data-tip="Undo: Took the file off Colour grade"]')).toBeAttached(); // the Undo is registered once the save returns
    await page.keyboard.press('Control+z');
    await expect.poll(url).toBe('https://example.com/graded.mov');

    // The project page: the pipeline milestone names the next step.
    await page.goto(`/projects/${project.id}`);
    await expect(page.getByText(/Next: /).first()).toBeVisible({ timeout: 40_000 });

    // The colorist sees the grade as theirs.
    await page.context().clearCookies();
    await signInAs(page, jordan);
    await page.goto(`/studio?project=${project.id}&tab=post&section=pipeline`);
    await expect(page.getByText(/Your part as Colorist: \d of \d done/)).toBeVisible({ timeout: 40_000 });
    await page.getByRole('switch', { name: 'Only mine' }).click(); // a DiscSwitch (role switch) since the pill census
    await expect(page.getByRole('listitem', { name: /^Colour grade:/ })).toBeVisible();
    await expect(page.getByRole('listitem', { name: /^Lock the picture:/ })).toHaveCount(0);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/finishing-path-colorist.png`, fullPage: true });
  });

  test('a deliverable\'s file is checked against what it usually has to be', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const sam = await stack.createUser({ label: 'finishspec' });
    const project = await stack.createProject(sam, { title: `Spec ${stack.tag}`, status: 'post-production' });
    const media = await stack.insert('media', { project_id: project.id, kind: 'video', title: 'Master v1', external_url: 'https://example.com/master.mp4', width: 1280, height: 720, duration_seconds: 60, created_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto(`/studio?project=${project.id}&tab=post&section=pipeline`);
    await page.getByRole('button', { name: 'Set up the path' }).click({ timeout: 40_000 });
    await expect(page.getByRole('listitem', { name: /^Lock the picture:/ })).toBeVisible({ timeout: 20_000 });
    await stack.admin.from('post_items').update({ asset_media_id: media.id }).eq('project_id', project.id).eq('step_key', 'picture-master');
    await page.reload();
    const master = page.getByRole('listitem', { name: /^Picture master/ });
    await expect(master.getByTestId('spec-problems')).toContainText('Smaller than expected: 1280 × 720', { timeout: 30_000 });
  });
});
