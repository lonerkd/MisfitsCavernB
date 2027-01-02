import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 3.58, Consistency: the Characters section also reads the schedule and the story days. A cut scene still on a shoot day and a
// present-line scene that goes back a story day are listed; a flashback is not. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = 'INT. HARBOR - NIGHT\n\nMAYA\nWe leave.\n\nEXT. ROOF - DAY\n\nBEN\nNot me.\n\nINT. CAR - DAY\n\nMAYA\nGo.\n\nINT. PAST - DAY\n\nBEN\nBefore.\n';

test.describe('Consistency across schedule and story days (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('lists a cut scene still scheduled and story days running backwards, and leaves a flashback alone', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'consist' });
    const project = await stack.createProject(owner, { title: `Consistency ${stack.tag}`, status: 'production' });
    const script = (await stack.insert('scripts', { title: 'Harbor', content: SCRIPT, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    const sc = (i: number, heading: string, extra: Record<string, unknown>) => stack.insert('scenes', { project_id: project.id, script_id: script, ordinal: i, scene_number: i + 1, title: heading, heading, ...extra });
    await sc(0, 'INT. HARBOR - NIGHT', { story_day: 3 });
    await sc(1, 'EXT. ROOF - DAY', { omitted: true, shoot_day: 2 });
    await sc(2, 'INT. CAR - DAY', { story_day: 2 });
    await sc(3, 'INT. PAST - DAY', { story_day: 1, story_layer: 'Flashback' });

    await signInAs(page, owner);
    await page.goto('/studio?tab=story&section=characters');
    await chooseProject(page, project.id, { timeout: 30_000 });
    const box = page.getByTestId('project-consistency');
    await expect(box).toBeVisible({ timeout: 30_000 });
    await expect(box.locator('[data-rule="cut-scene-scheduled"]')).toContainText('Scene 2 is cut but is still on shoot day 2');
    await expect(box.locator('[data-rule="story-days-backwards"]')).toHaveCount(1);
    await expect(box.locator('[data-rule="story-days-backwards"]')).toContainText('Scene 3 is on story day 2, after scene 1 on day 3');
    await page.setViewportSize({ width: 390, height: 844 });
    await box.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/consistency-390.png` });
  });
});
