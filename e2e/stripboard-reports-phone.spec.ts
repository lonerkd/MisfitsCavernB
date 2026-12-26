import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.10: the stripboard's one-liner (and the element and location reports) fit a phone: every button of the report
// group is on screen and the page does not scroll sideways. Opt-in: E2E_LOCAL_STACK=1. Screenshots go where SHOTS points.
const SCRIPT = ['INT. KITCHEN - NIGHT', '', 'Maya pours coffee.', '', 'EXT. PIER - DAY', '', 'Boats rock against the posts.', '', 'INT. HALL - DAY', '', 'Ben waits by the door.', ''].join('\n');

test.describe('Stripboard reports on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the one-liner buttons are all on screen at 390 px', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'stripphone' });
    const project = await stack.createProject(sam, { title: `Strip phone ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Pier', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/studio?tab=production&view=schedule');
    await chooseProject(page, project.id);
    const group = page.getByRole('group', { name: 'One-liner report' });
    await expect(group).toBeVisible({ timeout: 40_000 });
    await group.scrollIntoViewIfNeeded();
    const buttons = group.getByRole('button');
    expect(await buttons.count()).toBeGreaterThan(0);
    for (let i = 0; i < await buttons.count(); i++) {
      const box = (await buttons.nth(i).boundingBox())!;
      expect(box.x, `button ${i} starts on screen`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `button ${i} ends on screen`).toBeLessThanOrEqual(390);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/stripboard-390.png` });
  });
});
