import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.79 (c): a change made by somebody else reaches the project's facts without a reload or a focus change.
// The project hub suggests the next phase from the project's own data; a shoot day that passes (a row written by another
// person, here the service role) must make the suggestion appear on the page that is already open. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Project facts follow other people\'s changes (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a shoot day that passes elsewhere makes the open hub suggest Production', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'facts' });
    const project = await stack.createProject(owner, { title: `Facts ${stack.tag}`, status: 'pre-production' });

    await signInAs(page, owner);
    await page.goto(`/projects/${project.id}`);
    await expect(page.getByRole('heading', { name: 'Pre-Production', level: 2, exact: true })).toBeVisible({ timeout: 30_000 });
    const suggestion = page.getByRole('status').filter({ hasText: 'Looks like Production' });
    await expect(suggestion).toHaveCount(0);

    // Another person's change: the first shoot day has already come. No reload, no tab switch on this page.
    const added = await stack.admin.from('call_sheets').insert({ project_id: project.id, shoot_day: 1, shoot_date: '2020-01-06' });
    expect(added.error).toBeNull();

    await expect(suggestion).toContainText('your first shoot day has passed', { timeout: 30_000 });
  });
});
