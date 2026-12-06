import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Scene numbers that hold, in the Studio: a locked script's numbers (12, 12A) show on the scene cards, and a numbered scene
// cut from the script is listed as OMITTED, out of the scene list, with its number kept. Real browser, real local Supabase.
// Opt-in: E2E_LOCAL_STACK=1.
const LOCKED = ['INT. KITCHEN - DAY #12#', '', 'MAYA', 'Still up.', '', 'EXT. PIER - NIGHT #12A#', '', 'Waves.', '', 'INT. ATTIC - DAY #13#', '', 'Dust.', ''].join('\n');
const CUT = ['INT. KITCHEN - DAY #12#', '', 'MAYA', 'Still up.', '', 'INT. ATTIC - DAY #13#', '', 'Dust.', ''].join('\n');

test.describe('Scene numbers that hold (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a locked script’s numbers show, and a cut scene is OMITTED with its number kept', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const admin = stack.admin;
    const owner = await stack.createUser({ label: 'numbers' });
    const project = await stack.createProject(owner, { title: `Numbers ${stack.tag}`, status: 'production' });
    const script = await stack.insert('scripts', { title: 'Numbers', content: LOCKED, project_id: project.id, created_by: owner.id, last_edited_by: owner.id });

    await signInAs(page, owner);
    const open = async () => {
      await page.goto('/studio?tab=scenes');
      const picker = page.getByLabel('Active project');
      await picker.waitFor();
      if ((await picker.inputValue()) !== project.id) { await picker.selectOption(project.id); await page.goto('/studio?tab=scenes'); }
    };
    await open();
    await expect.poll(async () => (await admin.from('scenes').select('scene_label').eq('project_id', project.id).is('removed_at', null).order('ordinal')).data?.map((r) => r.scene_label), { timeout: 30_000 }).toEqual(['12', '12A', '13']);
    await expect(page.getByRole('article', { name: /^Scene 12A:/ })).toBeVisible();

    // The pier scene is cut from the locked script: it keeps 12A, is OMITTED, and leaves the list.
    expect((await admin.from('scripts').update({ content: CUT }).eq('id', (script as { id: string }).id)).error).toBeNull();
    await open();
    const omitted = page.getByTestId('omitted-scenes');
    await expect(omitted).toContainText('12A', { timeout: 30_000 });
    await expect(omitted).toContainText('OMITTED');
    await expect(page.getByRole('article', { name: /^Scene 12A:/ })).toHaveCount(0);
    await expect(page.getByRole('article', { name: /^Scene 13:/ })).toBeVisible();
    expect((await admin.from('scenes').select('omitted, removed_at, scene_label').eq('project_id', project.id).eq('scene_label', '12A').single()).data).toEqual({ omitted: true, removed_at: null, scene_label: '12A' });
  });
});
