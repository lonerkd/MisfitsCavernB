import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 3.79 (d): industry rules as data. A call sheet checks the rest since the previous day's wrap against the turnaround
// rule and says when the first meal is due. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Call sheet turnaround and meal rules (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  // Stamps are instants read on the viewer's clock: pin the browser to UTC so the seeded times read as written.
  test.use({ timezoneId: 'UTC' });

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
    // Lunch as the crew stamped it on set: Day 1 on time (due 13:00), Day 2 40 minutes late (due 11:00).
    const days = (await stack.admin.from('call_sheets').select('id, shoot_day').eq('project_id', project.id)).data!;
    const stamp = (day: number, local: string) => ({ project_id: project.id, call_sheet_id: days.find((d) => d.shoot_day === day)!.id, kind: 'lunch', at: `${local}Z`, created_by: owner.id });
    const logged = await stack.admin.from('set_log').insert([stamp(1, '2026-11-03T12:45:00'), stamp(2, '2026-11-04T11:40:00')]);
    expect(logged.error).toBeNull();

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/studio?tab=production&view=schedule');
    await chooseProject(page, project.id);
    await page.getByRole('button', { name: /^Day 2/ }).click({ timeout: 30_000 });
    await expect(page.getByTestId('turnaround-note')).toContainText('Only 9 h of rest since the Day 1 wrap; the turnaround rule is 10 h.');
    await expect(page.getByTestId('meal-note')).toContainText('First meal due by 11:00');
    const penalty = page.getByTestId('meal-penalty-note');
    await expect(penalty).toContainText('Meal penalty: lunch logged at 11:40, 40 min late: 2 units, $50 per person');
    await expect(penalty).toContainText("not a union's terms");
    // The warning style, which also means the sheet's stylesheet is in before the screenshot.
    await expect(penalty).toHaveCSS('font-weight', '700');
    await penalty.scrollIntoViewIfNeeded();
    await page.screenshot({ path: test.info().outputPath('meal-penalty.png') });
    // Day 1 had lunch before its deadline: the deadline shows, and no penalty.
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: /^Day 1/ }).click();
    await expect(page.getByTestId('meal-note')).toContainText('First meal due by 13:00');
    await expect(page.getByTestId('meal-penalty-note')).toHaveCount(0);
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: /^Day 2/ }).click();
   

    await page.getByLabel('Date', { exact: true }).fill('2026-11-05');
    await page.getByLabel('Date', { exact: true }).blur();
    await expect(page.getByTestId('turnaround-note')).toContainText('of rest since the Day 1 wrap (rule: 10 h)');
    await expect(page.getByTestId('turnaround-note')).not.toContainText('Only');
  });
});
