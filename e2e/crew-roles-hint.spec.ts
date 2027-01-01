import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.52: a Feature asks for a Director, a Producer and a First assistant director; the crew milestone on the project's Path
// names the ones nobody confirmed holds, and stops naming one once it is held. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Crew roles the format asks for (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the Path says which roles are still to confirm', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const sam = await stack.createUser({ label: 'crewroles' });
    const project = await stack.createProject(sam, { title: `Roles ${stack.tag}`, status: 'pre-production' });
    await stack.admin.from('projects').update({ project_type: 'Feature' }).eq('id', project.id);
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.goto(`/projects/${project.id}`);
    const line = page.getByText('Still to confirm: Director, Producer, First assistant director');
    await expect(line).toBeVisible({ timeout: 30_000 });
    if (process.env.SHOTS) await line.screenshot({ path: `${process.env.SHOTS}/crew-roles-still.png` });
    const crew = await stack.createUser({ label: 'crewroles2' });
    await stack.admin.from('project_crew').insert({ project_id: project.id, user_id: crew.id, role: 'contributor', craft: 'Director', status: 'confirmed' });
    await page.reload();
    await expect(page.getByText('Still to confirm: Producer, First assistant director')).toBeVisible({ timeout: 30_000 });
  });
});
