import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// Characters › Across the project (3.58): a finding can be dismissed ("It is on purpose"), moves to a Dismissed fold, comes back
// with "Show again", and a dismissal survives a reload (it is the person's own, stored in the database). Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. DOCK OFFICE - NIGHT', '', 'MAYA counts the tickets.', '', 'MAYA', 'Forty-one, forty-two.', '', 'INT. LIGHTHOUSE - DAY', '', 'The lamp turns.', '', 'EXT. FERRY TERMINAL - DAWN', '', 'The ferry comes in.', ''].join('\n');

for (const [name, size] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]] as const) {
  test.describe(`Dismiss a consistency finding, ${name} (local Supabase)`, () => {
    test.skip(!stackEnabled, stackSkipReason);

    test('dismiss, show again, and a dismissal sticks after a reload', async ({ page, stack }) => {
      test.setTimeout(240_000);
      const sam = await stack.createUser({ label: `consist${name}` });
      const project = await stack.createProject(sam, { title: `Consist ${stack.tag}`, status: 'pre-production' });
      await stack.insert('scripts', { title: 'Pier', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
      await signInAs(page, sam);
      await page.setViewportSize(size);
      await page.goto('/studio?tab=story&section=characters');
      await chooseProject(page, project.id);
      await expect.poll(async () => (await stack.admin.from('scenes').select('id').eq('project_id', project.id)).data?.length, { timeout: 60_000 }).toBe(3);
      // A cut scene still on a shoot day, and story days that run backwards.
      const scenes = (await stack.admin.from('scenes').select('id, scene_number').eq('project_id', project.id).order('scene_number')).data!;
      // A cut scene is one that held a number and left the script text: its row stays (omitted) and the schedule still points at it.
      await stack.insert('scenes', { project_id: project.id, script_id: (await stack.admin.from('scenes').select('script_id').eq('id', scenes[0].id).single()).data!.script_id, scene_number: 4, ordinal: 3, heading: 'INT. OLD BOATHOUSE - DAY', title: 'INT. OLD BOATHOUSE - DAY', scene_label: '4', omitted: true, shoot_day: 1 });
      await stack.admin.from('scenes').update({ story_day: 3, shoot_day: null }).eq('id', scenes[1].id);
      await stack.admin.from('scenes').update({ story_day: 1, shoot_day: null }).eq('id', scenes[2].id);
      await page.reload();
      await chooseProject(page, project.id);

      const panel = page.getByTestId('project-consistency');
      const findings = panel.locator('[data-testid="consistency-finding"]:visible');
      const cut = panel.locator('[data-rule="cut-scene-scheduled"]:visible');
      await expect(cut).toBeVisible({ timeout: 60_000 });
      await expect(panel.locator('[data-rule="story-days-backwards"]')).toBeVisible();
      const before = await findings.count();

      await cut.getByRole('button', { name: /^It is on purpose/ }).click();
      await expect(cut).toHaveCount(0);
      await expect(panel.getByText(/Dismissed · 1/)).toBeVisible();

      // It is stored: a reload keeps it in the fold.
      await page.reload();
      await chooseProject(page, project.id);
      await expect(panel.getByText(/Dismissed · 1/)).toBeVisible({ timeout: 40_000 });
      await expect(panel.locator('[data-rule="story-days-backwards"]')).toBeVisible();

      // Show it again.
      await panel.getByText(/Dismissed · 1/).click();
      await panel.getByRole('button', { name: /^Show again/ }).click();
      await expect(cut).toBeVisible();
      await expect(findings).toHaveCount(before);
    });
  });
}
