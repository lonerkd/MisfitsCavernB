import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.10 / 4.12: the breakdown's element and location reports save a real CSV with the project's own rows, and the
// editor's revision Diff sheet is not covered by the floating scene bar on a phone. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. KITCHEN - NIGHT', '', 'Maya pours coffee.', '', 'EXT. PIER - DAY', '', 'Boats rock against the posts.', ''].join('\n');

test.describe('Reports and the Diff sheet (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the element and location reports save a CSV holding the project\'s rows', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const sam = await stack.createUser({ label: 'reports' });
    const project = await stack.createProject(sam, { title: `Reports ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Pier', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/studio?tab=production&view=breakdown');
    await chooseProject(page, project.id);
    await expect.poll(async () => (await stack.admin.from('scenes').select('id').eq('project_id', project.id)).data?.length ?? 0, { timeout: 40_000 }).toBe(2);
    const scenes = (await stack.admin.from('scenes').select('id').eq('project_id', project.id).order('scene_number')).data!;
    const { data: cats } = await stack.admin.from('breakdown_categories').select('id, key').eq('project_id', project.id);
    const props = cats?.find((c) => c.key === 'props')?.id;
    expect(props).toBeTruthy();
    const lantern = (await stack.admin.from('breakdown_elements').insert({ project_id: project.id, category_id: props, name: 'Lantern', cost: 100 }).select('id').single()).data!.id;
    await stack.admin.from('scene_elements').insert([{ project_id: project.id, scene_id: scenes[0].id, element_id: lantern }]);
    await page.reload();
    await chooseProject(page, project.id);

    await expect(page.getByText('Lantern').first()).toBeVisible({ timeout: 40_000 });
    const reports = page.getByRole('group', { name: 'Reports' });
    await reports.scrollIntoViewIfNeeded();
    // Each report's "Print suite" opens its sheet: Print / PDF, CSV (and Excel). The CSV is the file looked at here.
    for (const [n, label, expected] of [[0, 'the element report', 'Lantern'], [1, 'the location report', 'KITCHEN']] as const) {
      await reports.getByRole('button', { name: /^Print suite/ }).nth(n).click();
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 30_000 }),
        page.getByRole('button', { name: `CSV: ${label}` }).click({ timeout: 15_000 }),
      ]);
      const csv = readFileSync((await download.path())!, 'utf8');
      expect(csv, `${label} holds ${expected}`).toContain(expected);
      expect(csv.split('\n').length, `${label} has a header and rows`).toBeGreaterThan(1);
      await page.keyboard.press('Escape');
    }
  });

  test('on a phone the revision Diff sheet is clear of the scene bar', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const sam = await stack.createUser({ label: 'diffphone' });
    const project = await stack.createProject(sam, { title: `Diff phone ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: SCRIPT + '\nINT. HALL - DAY\n\nBen waits.\n', project_id: project.id, created_by: sam.id, last_edited_by: sam.id })).id;
    await stack.admin.from('script_revisions').insert({ script_id: script, color_index: 1, label: 'Blue Revision', snapshot: SCRIPT, created_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/editor?view=write&script=${script}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).not.toHaveValue('', { timeout: 30_000 });
    await page.getByRole('button', { name: /^Tools:/ }).click();
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'View', exact: true }).first().click();
    const title = page.locator('h3', { hasText: 'Diff —' });
    await expect(title).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(800); // the sheet's own entrance
    // The sheet's Close button belongs to the sheet: nothing from the page (the scene bar, the Tools drawer) paints over it.
    const covered = await title.evaluate((h) => {
      let panel: HTMLElement | null = h as HTMLElement;
      while (panel && !panel.querySelector('button[aria-label="Close"]')) panel = panel.parentElement;
      const close = panel!.querySelector('button[aria-label="Close"]') as HTMLElement;
      const r = close.getBoundingClientRect();
      return !close.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    expect(covered).toBe(false);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/diff-390.png` });
  });
});
