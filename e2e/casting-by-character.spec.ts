import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.18 (the film graph): an audition and a casting decision are linked to their character by id
// (migration 20261127000800). An audition scheduled on the board carries the character's id; a decision
// reads under the character's current name after a rename, with the name it was made under beside it.
// Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. DOCK OFFICE - NIGHT', '', 'MAYA', 'We close at ten.', '', 'LUIS', 'Then we have an hour.', ''].join('\n');

test.describe('Casting by character (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('an audition is linked by id, and history follows a rename', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'castid' });
    const jo = await stack.createUser({ label: 'castidcrew' });
    const project = await stack.createProject(sam, { title: `Cast id ${stack.tag}`, status: 'pre-production' });
    await stack.insert('project_crew', { project_id: project.id, user_id: jo.id, craft: 'Actor', status: 'confirmed' });
    await stack.insert('scripts', { title: 'Pier', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto(`/studio?project=${project.id}&tab=production&view=crew`);
    await page.getByRole('button', { name: /^MAYA/ }).click({ timeout: 60_000 });

    await page.getByLabel('Candidate', { exact: true }).selectOption(jo.id);
    await page.getByLabel('Audition time').fill('2026-12-03T10:30');
    await page.getByRole('button', { name: 'Schedule' }).click();
    await expect(page.getByText('Audition scheduled')).toBeVisible();

    const maya = async () => (await stack.admin.from('characters').select('id').eq('project_id', project.id).eq('name', 'MAYA').single()).data!.id as string;
    const mayaId = await maya();
    await expect.poll(async () => (await stack.admin.from('casting_auditions').select('character_id').eq('project_id', project.id)).data).toEqual([{ character_id: mayaId }]);
    await expect(page.getByRole('button', { name: 'Cancel audition' })).toHaveCount(1);

    // A decision made under one name, then the character renamed: the board shows the current name.
    await stack.insert('casting_history', { project_id: project.id, character_name: 'LUIS', action: 'cast', actor_id: sam.id });
    const luisId = (await stack.admin.from('characters').select('id').eq('project_id', project.id).eq('name', 'LUIS').single()).data!.id;
    expect((await stack.admin.from('casting_history').select('character_id').eq('project_id', project.id).single()).data!.character_id).toBe(luisId);
    expect((await stack.admin.from('characters').update({ name: 'LUIS ORTEGA' }).eq('id', luisId)).error).toBeNull();
    await page.reload();
    await page.getByRole('button', { name: /^MAYA/ }).click({ timeout: 60_000 });
    await expect(page.getByText('(as LUIS)')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('LUIS ORTEGA', { exact: true })).toBeVisible();
    // The audition is still found under MAYA after the reload (read by id).
    await expect(page.getByRole('button', { name: 'Cancel audition' })).toHaveCount(1);
  });
});
