import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 3.51 slice 21: an article with no headings has no scenes; Plan the shoot makes one of each block, and they stay after a reload.
// Opt-in: E2E_LOCAL_STACK=1.
const ARTICLE = ['The harbour wakes before the town does.', '', 'Nets are mended on the quay while the bakers light their ovens.', '', 'By nine the boats are gone.'].join('\n');

test.describe('Plan the shoot (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('an article without headings becomes scenes on request, and keeps them', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'planshoot' });
    const project = await stack.createProject(owner, { title: `PlanShoot ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Harbour', format: 'prose', content: ARTICLE, project_id: project.id, created_by: owner.id, last_edited_by: owner.id });

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/studio?tab=scenes');
    await chooseProject(page, project.id);
    await page.getByRole('button', { name: 'Plan the shoot' }).click();
    await expect(page.getByText('1. The harbour wakes before the town does.')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('3. By nine the boats are gone.')).toBeVisible();

    await page.reload();
    await expect(page.getByText('3. By nine the boats are gone.')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Plan the shoot' })).toHaveCount(0);
  });
});
