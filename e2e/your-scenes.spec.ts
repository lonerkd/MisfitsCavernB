import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { linkCast } from './support/cast';

// BACKLOG 3.51 slice 18: a performer's day card lists the scenes they play in, the next day each is scheduled on. Opt-in: E2E_LOCAL_STACK=1.
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

test.describe('Your scenes (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a performer sees the scenes of their character and when they shoot', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'ysowner' });
    const actor = await stack.createUser({ label: 'ysactor' });
    const project = await stack.createProject(owner, { title: `Scenes ${stack.tag}`, status: 'production' });
    await stack.admin.from('project_crew').insert({ project_id: project.id, user_id: actor.id, role: 'contributor', craft: 'Actor', status: 'confirmed' });
    const script = (await stack.insert('scripts', { title: 'S', content: 'INT. HARBOR - NIGHT\n', project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    const mine = (await stack.insert('scenes', { project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'x', heading: 'INT. HARBOR - NIGHT', shoot_day: 1 })).id;
    const other = (await stack.insert('scenes', { project_id: project.id, script_id: script, ordinal: 1, scene_number: 2, title: 'y', heading: 'EXT. ROOF - DAY', shoot_day: 1 })).id;
    await linkCast(stack.admin, project.id, mine, ['MAYA']);
    await linkCast(stack.admin, project.id, other, ['BEN']);
    const maya = (await stack.admin.from('characters').select('id').eq('project_id', project.id).eq('name', 'MAYA').single()).data!.id as string;
    expect((await stack.admin.from('character_castings').insert({ project_id: project.id, character_name: 'MAYA', character_id: maya, crew_user_id: actor.id, created_by: owner.id })).error).toBeNull();
    expect((await stack.admin.from('call_sheets').insert({ project_id: project.id, shoot_day: 1, shoot_date: day(3), general_call: '07:00' })).error).toBeNull();

    await signInAs(page, actor);
    await page.goto('/community');
    const card = page.getByTestId('my-scenes');
    await expect(card).toBeVisible({ timeout: 30_000 });
    await expect(card).toContainText('INT. HARBOR - NIGHT');
    await expect(card).toContainText('as MAYA');
    await expect(card).toContainText('Day 1');
    await expect(card).not.toContainText('EXT. ROOF - DAY');
  });
});
