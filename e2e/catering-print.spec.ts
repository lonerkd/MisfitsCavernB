import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import { openPrintSuite } from './support/print';

// BACKLOG 3.45: the meal plan prints through the kit, with a CSV beside it. Opt-in: E2E_LOCAL_STACK=1.
test.describe('The meal plan prints (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the CSV holds the planned day, its vendor and its dietary needs', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'mealprint' });
    const project = await stack.createProject(owner, { title: `MealPrint ${stack.tag}`, status: 'pre-production' });
    await stack.admin.from('projects').update({ settings: { catering: { '1': { headcount: 40, mealTime: '13:00', dietary: '3 vegan', vendor: 'Harbor Catering', notes: 'North gate', status: 'ordered' } } } }).eq('id', project.id);
    const content = 'INT. HARBOR - DAY\n\nMAYA waits.\n';
    const script = (await stack.insert('scripts', { title: 'Harbor', content, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.admin.from('scenes').insert({ project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'INT. HARBOR - DAY', heading: 'INT. HARBOR - DAY', shoot_day: 1 });
    const sheet = await stack.admin.from('call_sheets').insert({ project_id: project.id, shoot_day: 1, shoot_date: '2026-11-03', general_call: '07:00' }).select('id').single();
    expect(sheet.error).toBeNull();

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/studio?tab=production&view=catering');
    await chooseProject(page, project.id);
    // The days load after the project: wait for the plan to show before the document is built from them.
    await expect(page.getByText('Harbor Catering').first()).toBeVisible({ timeout: 30_000 });
    await openPrintSuite(page, 'the meal plan');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV: the meal plan' }).click()]);
    const csv = readFileSync((await download.path())!, 'utf8');
    expect(csv, csv).toMatch(/Day,Date,People,Meal,Status,Vendor,Dietary,Notes/);
    expect(csv).toContain('Harbor Catering');
    expect(csv).toContain('3 vegan');
    expect(csv).toContain('Ordered');
  });
});

test.describe('The transport sheet prints (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the CSV lists the day\'s stops with their address', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'transprint' });
    const project = await stack.createProject(owner, { title: `TransPrint ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Harbor', content: 'INT. HARBOR - DAY\n\nMAYA waits.\n', project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.admin.from('scenes').insert({ project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'INT. HARBOR - DAY', heading: 'INT. HARBOR - DAY', location: 'HARBOR', shoot_day: 1 });
    // Writing the scene made its place; this gives that record an address and a contact.
    const place = await stack.admin.from('project_locations').upsert({ project_id: project.id, name: 'HARBOR', address: '1 Dock Road', contact: 'Ana 555', created_by: owner.id }, { onConflict: 'project_id,name' });
    expect(place.error).toBeNull();
    const sheet = await stack.admin.from('call_sheets').insert({ project_id: project.id, shoot_day: 1, shoot_date: '2026-11-03', general_call: '07:00' });
    expect(sheet.error).toBeNull();

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/studio?tab=production&view=transport');
    await chooseProject(page, project.id);
    await expect(page.getByText('1 Dock Road').first()).toBeVisible({ timeout: 30_000 });
    await openPrintSuite(page, 'the transport sheet');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV: the transport sheet' }).click()]);
    const csv = readFileSync((await download.path())!, 'utf8');
    expect(csv, csv).toMatch(/Day,Date,Stop,Location,Address,Contact/);
    expect(csv).toContain('1 Dock Road');
    expect(csv).toContain('Ana 555');
  });
});
