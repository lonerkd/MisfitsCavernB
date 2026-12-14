import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Launch gate: one seeded journey from an idea to delivery, in a real browser. A project starts as an idea with a script; the
// story tools read it (characters), the shoot day shows its path, post sets up the finishing path and locks the picture, and a
// deliverable's file is checked against what it has to be. The project's status moves the way the owner would move it.
// Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. FERRY - NIGHT', '', 'MAYA stands at the rail.', '', 'MAYA', 'Do you remember the harbour?', '', 'EXT. PIER - DAWN', '', 'ELI', 'Not yet.', ''].join('\n');
const d = new Date();
const TODAY = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

test.describe('Idea to delivery (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('write it, shoot it, finish it, deliver it', async ({ page, stack }) => {
    test.setTimeout(360_000);
    const sam = await stack.createUser({ label: 'journey' });
    const admin = stack.admin;
    const project = await stack.createProject(sam, { title: `Journey ${stack.tag}`, status: 'development' });
    await stack.insert('scripts', { title: 'Ferry', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });

    // Idea: the story tools read the script.
    await page.goto(`/studio?project=${project.id}&tab=story&section=characters`);
    await expect(page.getByTestId('character-insights')).toBeVisible({ timeout: 40_000 });
    await expect.poll(async () => (await admin.from('scenes').select('id').eq('project_id', project.id).is('removed_at', null)).data?.length, { timeout: 40_000 }).toBe(2);

    // The shoot: a call sheet for today, and the day's path says what comes first.
    await admin.from('projects').update({ status: 'production' }).eq('id', project.id);
    await admin.from('call_sheets').insert({ project_id: project.id, shoot_day: 1, shoot_date: TODAY, general_call: '07:00', estimated_wrap: '19:00' });
    await page.goto(`/studio?project=${project.id}&tab=production&view=onset`);
    await expect(page.getByTestId('day-path')).toContainText('Next: Send the call sheet', { timeout: 40_000 });

    // Post: a cut, the finishing path, and the picture lock earned by locking the cut.
    await admin.from('projects').update({ status: 'post-production' }).eq('id', project.id);
    await stack.insert('post_cuts', { project_id: project.id, title: 'Fine cut', url: 'https://example.com/fine', created_by: sam.id });
    await page.goto(`/studio?project=${project.id}&tab=post&section=pipeline`);
    await page.getByRole('button', { name: 'Set up the path' }).click({ timeout: 40_000 });
    await expect(page.getByRole('listitem', { name: /^Lock the picture:/ })).toContainText('Lock a cut first', { timeout: 30_000 });
    await page.getByRole('tab', { name: /Cut review/ }).click();
    await page.getByRole('button', { name: 'Lock cut Fine cut' }).click();
    await page.getByRole('button', { name: 'Lock', exact: true }).click();
    await expect(page.getByText('This cut is locked, so it takes no new notes.')).toBeVisible({ timeout: 30_000 });
    await page.getByRole('tab', { name: /Finishing path/ }).click();
    await expect(page.getByRole('listitem', { name: 'Lock the picture: Ready to tick' })).toBeVisible({ timeout: 30_000 });
    const lockDial = page.getByRole('slider', { name: 'Status of Lock the picture' });
    await lockDial.click();
    await expect(lockDial).toHaveAttribute('aria-valuetext', 'In progress', { timeout: 30_000 });
    await lockDial.click();
    await expect(lockDial).toHaveAttribute('aria-valuetext', 'In review', { timeout: 30_000 });
    await lockDial.click(); // → done
    await expect(page.getByRole('listitem', { name: 'Lock the picture: Done' })).toBeVisible({ timeout: 30_000 });
    await expect.poll(async () => (await admin.from('post_items').select('done_by').eq('project_id', project.id).eq('step_key', 'picture-lock').single()).data?.done_by).toBe(sam.id);

    // Delivery: the master's file is checked against what it usually has to be.
    const media = await stack.insert('media', { project_id: project.id, kind: 'video', title: 'Master v1', external_url: 'https://example.com/master.mp4', width: 1280, height: 720, duration_seconds: 60, created_by: sam.id });
    await admin.from('post_items').update({ asset_media_id: media.id }).eq('project_id', project.id).eq('step_key', 'picture-master');
    await page.goto(`/studio?project=${project.id}&tab=post&section=pipeline`);
    await expect(page.getByRole('listitem', { name: /^Picture master/ }).getByTestId('spec-problems')).toContainText('Smaller than expected: 1280 × 720', { timeout: 40_000 });

    // The project page names where the project stands.
    await page.goto(`/projects/${project.id}`);
    await expect(page.getByText(/Next: /).first()).toBeVisible({ timeout: 40_000 });
  });
});
