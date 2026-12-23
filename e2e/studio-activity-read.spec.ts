import { test, expect, stackEnabled, stackSkipReason } from './support/stack';
import { chooseProject } from './support/project';

// An activity read that fails is an error with Retry, never "Nothing yet" (opt-in: E2E_LOCAL_STACK=1).
test.describe('Studio activity read failure (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('shows the error, not a quiet project, and Retry brings the activity back', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'act' });
    const project = await stack.createProject(owner, { status: 'pre-production' });
    const action = `locked the shooting draft ${stack.tag}`;
    await stack.insert('activity_feed', { user_id: owner.id, action, target_type: 'project', target_id: project.id, metadata: { project_id: project.id } });

    await stack.signIn(page, owner);
    await page.goto('/studio?tab=overview');
    await chooseProject(page, project.id);
    await expect(page.getByText(action)).toBeVisible({ timeout: 30_000 });

    await page.route('**/rest/v1/activity_feed*', (route) => route.abort());
    await page.reload();
    const bar = page.getByRole('alert').filter({ hasText: 'Could not read the project’s recent activity' });
    await expect(bar).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Nothing yet.')).toHaveCount(0);

    await page.unroute('**/rest/v1/activity_feed*');
    await bar.getByRole('button', { name: 'Retry' }).click();
    await expect(bar).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByText(action)).toBeVisible();
  });
});
