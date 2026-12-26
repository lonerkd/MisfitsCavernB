import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import { openPrintSuite } from './support/print';

// BACKLOG 3.45: the readiness board prints through the kit, with a CSV beside it. Opt-in: E2E_LOCAL_STACK=1.
test.describe('The readiness board prints (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the CSV lists each scene with its state and what is missing', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'readyprint' });
    const project = await stack.createProject(owner, { title: `ReadyPrint ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Harbor', content: 'INT. HARBOR - DAY\n\nMAYA waits.\n', project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    const made = await stack.admin.from('scenes').insert({ project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'INT. HARBOR - DAY', heading: 'INT. HARBOR - DAY', location: 'HARBOR', shoot_day: 1 });
    expect(made.error).toBeNull();
    const sheet = await stack.admin.from('call_sheets').insert({ project_id: project.id, shoot_day: 1, shoot_date: '2026-11-03', general_call: '07:00' });
    expect(sheet.error).toBeNull();

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/studio?tab=production&view=readiness');
    await chooseProject(page, project.id);
    await expect(page.getByText('Ready to shoot').first()).toBeVisible({ timeout: 30_000 });
    await openPrintSuite(page, 'the readiness board');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV: the readiness board' }).click()]);
    const csv = readFileSync((await download.path())!, 'utf8');
    expect(csv, csv).toMatch(/Day,Date,Sc,Heading,State,Still missing/);
    expect(csv).toContain('INT. HARBOR - DAY');
    expect(csv).toMatch(/Blocked|Ready/);
  });
});
