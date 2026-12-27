import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.51 slice 18: a performer's My calls shows what is still asked of them after the shoot (ADR and walla lines for their character).
// Opt-in: E2E_LOCAL_STACK=1.
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

test.describe('After the shoot (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a performer sees the ADR line asked of their character, and not another', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'afterowner' });
    const actor = await stack.createUser({ label: 'afteractor' });
    const project = await stack.createProject(owner, { title: `After ${stack.tag}`, status: 'post-production' });
    await stack.admin.from('project_crew').insert({ project_id: project.id, user_id: actor.id, role: 'contributor', craft: 'Actor', status: 'confirmed' });
    const chars = await stack.admin.from('characters').upsert([{ project_id: project.id, name: 'MAYA' }, { project_id: project.id, name: 'BEN' }], { onConflict: 'project_id,name' }).select('id, name');
    expect(chars.error).toBeNull();
    const id = (n: string) => chars.data!.find((c) => c.name === n)!.id as string;
    expect((await stack.admin.from('character_castings').insert({ project_id: project.id, character_name: 'MAYA', character_id: id('MAYA'), crew_user_id: actor.id, created_by: owner.id })).error).toBeNull();
    expect((await stack.admin.from('call_sheets').insert({ project_id: project.id, shoot_day: 1, shoot_date: day(-5), general_call: '07:00' })).error).toBeNull();
    const rec = (item_id: string, character_id: string, data: Record<string, unknown>) => ({ project_id: project.id, kind: 'spotting', item_id, character_id, data, created_by: owner.id });
    const made = await stack.admin.from('production_records').insert([
      rec('s1', id('MAYA'), { scene: '4', tc: '00:12:10', kind: 'ADR', note: 'Cleaner "you are late"', source: '', status: 'to spot' }),
      rec('s2', id('BEN'), { scene: '5', tc: '00:20:00', kind: 'ADR', note: 'Ben only', source: '', status: 'to spot' }),
    ]);
    expect(made.error).toBeNull();

    await signInAs(page, actor);
    await page.goto('/call');
    const section = page.getByTestId('after-shoot');
    await expect(section).toBeVisible({ timeout: 30_000 });
    await expect(section).toContainText('Cleaner "you are late"');
    await expect(section).not.toContainText('Ben only');
  });
});
