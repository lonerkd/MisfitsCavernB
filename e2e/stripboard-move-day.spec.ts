import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// Moving a whole shoot day on the stripboard, in a real browser against a local stack: the owner swaps Day 3 with Day 2
// (its scenes go, the dates stay with the numbers), undoes it with Ctrl+Z, and a day with a sent call sheet offers no move;
// then moves Day 4 to Day 2 from its "Move to" picker and puts an empty day before Day 2.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Move a shoot day (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `md-owner.${TAG}@journey.test` };
  let projectId = '';
  const sceneOn: Record<number, string> = {};

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `mdowner${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Move days ${TAG}`, creator_id: owner.id, status: 'pre-production' }).select('id').single()).data!.id;
    const scriptId = (await admin.from('scripts').insert({ title: 'Days', content: 'INT. KITCHEN - DAY\n\nA.\n\nEXT. ROOF - NIGHT\n\nB.\n\nINT. HALL - DAY\n\nC.\n\nEXT. PARK - DAY\n\nD.\n', project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
    const rows = (await admin.from('scenes').insert([
      { project_id: projectId, script_id: scriptId, ordinal: 0, scene_number: 1, title: 'INT. KITCHEN - DAY', heading: 'INT. KITCHEN - DAY', location: 'Kitchen', shoot_day: 1 },
      { project_id: projectId, script_id: scriptId, ordinal: 1, scene_number: 2, title: 'EXT. ROOF - NIGHT', heading: 'EXT. ROOF - NIGHT', location: 'Roof', shoot_day: 2 },
      { project_id: projectId, script_id: scriptId, ordinal: 2, scene_number: 3, title: 'INT. HALL - DAY', heading: 'INT. HALL - DAY', location: 'Hall', shoot_day: 3 },
      { project_id: projectId, script_id: scriptId, ordinal: 3, scene_number: 4, title: 'EXT. PARK - DAY', heading: 'EXT. PARK - DAY', location: 'Park', shoot_day: 4 },
    ]).select('id, scene_number')).data!;
    for (const r of rows as Array<{ id: string; scene_number: number }>) sceneOn[r.scene_number] = r.id;
    await admin.from('shoot_days').update({ shoot_date: '2027-02-02' }).eq('project_id', projectId).eq('day_number', 2);
    await admin.from('shoot_days').update({ shoot_date: '2027-02-03' }).eq('project_id', projectId).eq('day_number', 3);
    // Day 1's call sheet is sent: Day 1 keeps its number, and Day 2 cannot move into it.
    const sheetId = (await admin.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: '2027-02-01', general_call: '07:00' }).select('id').single()).data!.id;
    const asOwner = stack.anonClient();
    expect((await asOwner.auth.signInWithPassword({ email: owner.email, password: PASSWORD })).error).toBeNull();
    expect((await asOwner.rpc('issue_call_sheet', { p_sheet: sheetId })).error).toBeNull();
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
    if (owner.id) await admin.auth.admin.deleteUser(owner.id);
  });

  const dayOf = async (n: number) => (await admin.from('scenes').select('shoot_day').eq('id', sceneOn[n]).single()).data?.shoot_day;

  test('swap Day 3 with Day 2, undo it, and a sent day offers no move', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/studio?tab=production&view=schedule');
    await chooseProject(page, projectId);

    await expect(page.getByRole('button', { name: 'Move Day 3 earlier' })).toBeEnabled({ timeout: 30_000 });
    // Day 1 is sent, so neither it nor Day 2 (whose earlier neighbour is Day 1) can move across it.
    await expect(page.getByRole('button', { name: 'Move Day 1 later' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Move Day 2 earlier' })).toBeDisabled();

    await page.getByRole('button', { name: 'Move Day 3 earlier' }).click();
    await expect.poll(() => dayOf(3)).toBe(2);
    expect(await dayOf(2)).toBe(3);
    expect(await dayOf(4)).toBe(4);
    const dates = (await admin.from('shoot_days').select('day_number, shoot_date').eq('project_id', projectId).in('day_number', [2, 3]).order('day_number')).data;
    expect(dates).toEqual([{ day_number: 2, shoot_date: '2027-02-02' }, { day_number: 3, shoot_date: '2027-02-03' }]);
    await expect(page.getByRole('list', { name: 'Day 2 scenes' })).toContainText('HALL');

    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    await expect.poll(() => dayOf(3)).toBe(3);
    expect(await dayOf(2)).toBe(2);
    await expect(page.getByRole('list', { name: 'Day 2 scenes' })).toContainText('ROOF');
  });

  test('move Day 4 to Day 2 from the picker, then put an empty day before Day 2', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/studio?tab=production&view=schedule');
    await chooseProject(page, projectId);

    const picker = page.getByRole('combobox', { name: 'Move Day 4 to' });
    await expect(picker).toBeEnabled({ timeout: 30_000 });
    // Day 1 is sent: it moves nowhere, and no day can be put before it.
    await expect(page.getByRole('combobox', { name: 'Move Day 1 to' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Add an empty day before Day 1' })).toBeDisabled();

    await picker.selectOption('2');
    await expect.poll(() => dayOf(4)).toBe(2);
    expect(await dayOf(2)).toBe(3);
    expect(await dayOf(3)).toBe(4);

    await page.getByRole('button', { name: 'Add an empty day before Day 2' }).click();
    await expect.poll(() => dayOf(4)).toBe(3);
    expect(await dayOf(2)).toBe(4);
    expect(await dayOf(3)).toBe(5);
    expect(await dayOf(1)).toBe(1);
    await expect(page.getByRole('list', { name: 'Day 2 scenes' })).not.toContainText(/KITCHEN|ROOF|HALL|PARK/);
  });
});

// The first board a script offers reads places as the board does: a room kept as its own location is its own place.
test.describe('First board from a script (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `fb-owner.${TAG}@journey.test` };
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `fbowner${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `First board ${TAG}`, creator_id: owner.id, status: 'pre-production' }).select('id').single()).data!.id;
    const places = ['HOUSE - KITCHEN', 'STREET', 'HOUSE - BEDROOM', 'HOUSE - KITCHEN'];
    // About two pages a scene, two to a standard day: the Studio measures length from the script's own text.
    const content = places.map((place) => `INT. ${place} - DAY\n\n${'Someone waits.\n\n'.repeat(52)}`).join('');
    const scriptId = (await admin.from('scripts').insert({ title: 'Rooms', content, project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
    expect((await admin.from('project_locations').insert([{ project_id: projectId, name: 'HOUSE' }, { project_id: projectId, name: 'HOUSE - KITCHEN' }])).error).toBeNull();
    expect((await admin.from('scenes').insert(places.map((location, i) => ({ project_id: projectId, script_id: scriptId, ordinal: i, scene_number: i + 1, title: `INT. ${location} - DAY`, heading: `INT. ${location} - DAY`, location, time_of_day: 'DAY', est_duration: '16/8', shoot_day: 1 })))).error).toBeNull();
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
    if (owner.id) await admin.auth.admin.deleteUser(owner.id);
  });

  test('the kept room shoots as one block, apart from the rest of the house', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/studio?tab=production&view=schedule');
    await chooseProject(page, projectId);

    const offer = page.getByRole('region', { name: 'A first board from your script' });
    await expect(offer).toContainText('3 locations', { timeout: 30_000 });
    await offer.getByRole('button', { name: 'Use this board' }).click();
    const byScene = async () => (await admin.from('scenes').select('scene_number, shoot_day').eq('project_id', projectId).order('scene_number')).data!.map((r) => r.shoot_day);
    // Day 1 is the kitchen (scenes 1 and 4); Day 2 the street and the rest of the house.
    await expect.poll(byScene).toEqual([1, 2, 2, 1]);
  });
});
