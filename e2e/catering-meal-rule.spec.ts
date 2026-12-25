import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 3.79 (d): a project's own first-meal rule reaches the meal plan, not only the call sheet. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Catering follows the project meal rule (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a five-hour rule suggests the meal at five hours and saves that time', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'meal' });
    const project = await stack.createProject(owner, { title: `Meals ${stack.tag}`, status: 'pre-production' });
    await stack.admin.from('projects').update({ settings: { industry_rules: { mealAfterHours: 5 } } }).eq('id', project.id);
    const content = 'INT. HARBOR - DAY\n\nMAYA waits.\n';
    const script = (await stack.insert('scripts', { title: 'Harbor', content, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.admin.from('scenes').insert({ project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'INT. HARBOR - DAY', heading: 'INT. HARBOR - DAY', shoot_day: 1 });
    const sheet = await stack.admin.from('call_sheets').insert({ project_id: project.id, shoot_day: 1, shoot_date: '2026-11-03', general_call: '07:00' }).select('id').single();
    expect(sheet.error).toBeNull();
    const called = await stack.admin.from('call_sheet_calls').insert({ call_sheet_id: sheet.data!.id, project_id: project.id, character_name: 'MAYA' });
    expect(called.error).toBeNull();

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/studio?tab=production&view=catering');
    await chooseProject(page, project.id);
    const note = page.getByRole('note').filter({ hasText: 'call sheet has' });
    await expect(note).toContainText('first meal by 12:00 (5 h after the 07:00 call)', { timeout: 30_000 });
    await page.screenshot({ path: test.info().outputPath('catering-rule.png') });
    await note.getByRole('button', { name: 'Use these' }).click();
    await expect(page.getByText('1 · 12:00')).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('catering-rule-saved.png') });

    // On the deadline is on time; a minute after it is flagged.
    const late = page.getByRole('note').filter({ hasText: 'after the first meal deadline' });
    await expect(late).toHaveCount(0);
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByPlaceholder('12:30').fill('12:01');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(late).toContainText('12:01 is after the first meal deadline of 12:00', { timeout: 30_000 });
    await page.screenshot({ path: test.info().outputPath('catering-late.png') });
  });
});
