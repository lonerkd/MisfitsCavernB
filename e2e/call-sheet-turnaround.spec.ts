import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 3.79 (d): industry rules as data. A call sheet checks the rest since the previous day's wrap against the turnaround
// rule and says when the first meal is due. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Call sheet turnaround and meal rules (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Day 2 warns of a short turnaround and names the meal time', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'turn' });
    const project = await stack.createProject(owner, { title: `Turnaround ${stack.tag}`, status: 'pre-production' });
    const content = 'INT. HARBOR - NIGHT\n\nMAYA waits.\n\nEXT. PIER - DAY\n\nMAYA walks.\n';
    const script = (await stack.insert('scripts', { title: 'Harbor', content, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.admin.from('scenes').insert([
      { project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'INT. HARBOR - NIGHT', heading: 'INT. HARBOR - NIGHT', shoot_day: 1 },
      { project_id: project.id, script_id: script, ordinal: 1, scene_number: 2, title: 'EXT. PIER - DAY', heading: 'EXT. PIER - DAY', shoot_day: 2 },
    ]);
    const seeded = await stack.admin.from('call_sheets').insert([
      { project_id: project.id, shoot_day: 1, shoot_date: '2026-11-03', general_call: '07:00', estimated_wrap: '20:00' },
      { project_id: project.id, shoot_day: 2, shoot_date: '2026-11-04', general_call: '05:00' },
    ]);
    expect(seeded.error).toBeNull();

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/studio?tab=production&view=schedule');
    await chooseProject(page, project.id);
    await page.getByRole('button', { name: /^Day 2/ }).click({ timeout: 30_000 });
    await expect(page.getByTestId('turnaround-note')).toContainText('Only 9 h of rest since the Day 1 wrap; the turnaround rule is 10 h.');
    await expect(page.getByTestId('meal-note')).toContainText('First meal due by 11:00');
   

    await page.getByLabel('Date', { exact: true }).fill('2026-11-05');
    await page.getByLabel('Date', { exact: true }).blur();
    await expect(page.getByTestId('turnaround-note')).toContainText('of rest since the Day 1 wrap (rule: 10 h)');
    await expect(page.getByTestId('turnaround-note')).not.toContainText('Only');
  });
});
