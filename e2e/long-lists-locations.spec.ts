import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// Locations' world warnings scroll in a window past four, and every warning stays reachable (Peter, 2026-12-28). Opt-in: E2E_LOCAL_STACK=1.
const PLACES = ['DOCK', 'CANNERY', 'HARBOUR', 'LIGHTHOUSE', 'FERRY', 'MARKET', 'CHAPEL', 'QUARRY'];
const SCRIPT = PLACES.map((p) => `INT. ${p} - DAY\n\nSomeone waits.\n`).join('\n');

test.describe('Long lists in Locations (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('eight places with no cost give a scrolling warnings window with every note reachable', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'longlocs' });
    const project = await stack.createProject(sam, { title: `Locs ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Many', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/studio?tab=production&view=locations');
    await chooseProject(page, project.id);
    const win = page.getByLabel('All warnings', { exact: true });
    await expect(win).toBeVisible({ timeout: 60_000 });
    expect(await win.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
    await win.evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await expect(win.getByTestId('world-warning').last()).toBeVisible();
    await expect(win.getByTestId('world-warning')).toHaveCount(8);
  });
});
