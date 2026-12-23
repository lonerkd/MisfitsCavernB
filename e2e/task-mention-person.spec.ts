import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// A person can be @mentioned in a hub task: the picker offers the crew, the task shows them as
// @name, and they are told with a 'mention' notification (BACKLOG 3.18, mentions). Opt-in: E2E_LOCAL_STACK=1.
test.describe('Mentioning a person in a task (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the crew member is offered, shown and told', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'mentionowner' });
    const crew = await stack.createUser({ label: 'mentioncrew' });
    const project = await stack.createProject(owner, { title: `Task mention ${stack.tag}`, status: 'pre-production' });
    await stack.insert('project_crew', { project_id: project.id, user_id: crew.id, craft: 'Gaffer', status: 'confirmed' });

    await signInAs(page, owner);
    await page.goto(`/projects/${project.id}`);
    const field = page.getByPlaceholder(/Add a task/);
    await field.click();
    await field.pressSequentially(`Rig the lights with @${crew.username.slice(0, 12)}`);
    await page.getByRole('option', { name: new RegExp(`Person\\s*${crew.username}`) }).click();
    await field.press('Enter');

    const chip = page.getByRole('link', { name: `@${crew.username}`, exact: true });
    await expect(chip).toBeVisible({ timeout: 30_000 });
    await expect(chip).toHaveAttribute('href', `/u/${crew.username}`);

    await expect.poll(async () => {
      const { data } = await stack.admin.from('notifications').select('title, link').eq('user_id', crew.id).eq('type', 'mention');
      return data ?? [];
    }, { timeout: 15_000 }).toEqual([{ title: `${owner.username} mentioned you in a task`, link: `/projects/${project.id}` }]);
    await stack.admin.from('notifications').delete().eq('user_id', crew.id);

    // No graph link to a person was attempted (it would have failed and said so).
    await expect(page.getByText(/mentions weren’t saved/)).toHaveCount(0);
  });
});
