import { test, expect, stackEnabled, stackSkipReason } from './support/stack';
import { chooseProject } from './support/project';

// A crew read that fails is an error with Retry, never "No crew yet" (opt-in: E2E_LOCAL_STACK=1).
test.describe('Studio crew read failure (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('shows the error, not an empty crew, and Retry brings the crew back', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'cro' });
    const mate = await stack.createUser({ label: 'crm' });
    const project = await stack.createProject(owner, { status: 'pre-production' });
    await stack.insert('project_crew', { project_id: project.id, user_id: mate.id, role: 'contributor', craft: 'Gaffer', status: 'confirmed' });

    await stack.signIn(page, owner);
    await page.goto('/studio?tab=production&view=crew');
    await chooseProject(page, project.id);
    await expect(page.getByText(mate.username).first()).toBeVisible({ timeout: 30_000 });

    await page.route('**/rest/v1/project_crew*', (route) => route.abort());
    await page.reload();
    const bar = page.getByRole('alert').filter({ hasText: 'Could not read the project’s crew' });
    await expect(bar).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('No crew yet')).toHaveCount(0);

    await page.unroute('**/rest/v1/project_crew*');
    await bar.getByRole('button', { name: 'Retry' }).click();
    await expect(bar).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByText(mate.username).first()).toBeVisible();
    await expect(page.getByText('No crew yet')).toHaveCount(0);
  });
});
