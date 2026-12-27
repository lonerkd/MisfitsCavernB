import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import { openPrintSuite } from './support/print';

// BACKLOG 3.51 slice 20: the editor's Assembly list on Post > Editorial handoff: the circled takes in script order, with a CSV and a marker list.
// Opt-in: E2E_LOCAL_STACK=1.
test.describe('The Assembly list (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('lists the circled takes in script order and exports them', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'assembly' });
    const project = await stack.createProject(owner, { title: `Assembly ${stack.tag}`, status: 'production' });
    const script = (await stack.insert('scripts', { title: 'A', content: 'INT. KITCHEN - DAY\n\nMAYA waits.\n', project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    const sceneId = (await stack.insert('scenes', { project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'INT. KITCHEN - DAY', heading: 'INT. KITCHEN - DAY', shoot_day: 1 })).id;
    const shot = (await stack.insert('shots', { project_id: project.id, scene_id: sceneId, shot_number: '1A' })).id;
    const rec = (item_id: string, data: Record<string, unknown>) => ({ project_id: project.id, kind: 'scriptNotes', item_id, data, created_by: owner.id });
    const made = await stack.admin.from('production_records').insert([
      rec('t1', { scene_ids: [sceneId], scene: '1', shot_id: shot, take: '2', slate: 'A-2', circle: true, from_line: 1, to_line: 2, duration_s: 75 }),
      rec('t2', { scene_ids: [sceneId], scene: '1', shot_id: shot, take: '1', slate: 'A-1', circle: false, duration_s: 60 }),
    ]);
    expect(made.error).toBeNull();

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/studio?tab=post&view=editorial');
    await chooseProject(page, project.id);
    const panel = page.getByTestId('assembly-list');
    await expect(panel).toBeVisible({ timeout: 30_000 });
    await expect(panel.getByRole('list', { name: 'Circled takes in script order' })).toContainText('take 2 (A-2)');
    await expect(panel.getByRole('list', { name: 'Circled takes in script order' })).not.toContainText('take 1 (A-1)');
    await expect(panel.getByRole('status')).toContainText('1 circled take · 1:15');

    const [markers] = await Promise.all([page.waitForEvent('download'), panel.getByRole('button', { name: /Marker list/ }).click()]);
    expect(readFileSync((await markers.path())!, 'utf8')).toMatch(/01:00:00:00\t1\/1A\/2\tA-2/);
    await openPrintSuite(page, 'the assembly list');
    const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV: the assembly list' }).click()]);
    expect(readFileSync((await csv.path())!, 'utf8')).toMatch(/Scene,Shot,Take,Slate,Length,Lines,Photo/);
  });
});
