import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// A notes project has no phases, so no Library § Pitch, unless it already has a pitch board: then its links open it (3.66).
const PASSWORD = randomUUID();

test.describe('Pitch on a notes project (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let email: string;
  let bareId: string;
  let boardId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    email = `np.${Date.now()}@journey.test`;
    const user = await stack.createUser({ email, password: PASSWORD, username: `np${Date.now().toString(36)}` });
    const project = async (title: string) =>
      (await admin.from('projects').insert({ title, creator_id: user.id, project_type: 'Notes' }).select('id').single()).data!.id as string;
    bareId = await project('Bare Notes');
    boardId = await project('Boarded Notes');
    const { data: board, error } = await admin.from('portfolio_projects')
      .insert({ user_id: user.id, title: 'The Board', source_project_id: boardId }).select('id').single();
    if (error) throw error;
    const block = await admin.from('portfolio_blocks').insert({ portfolio_project_id: board!.id, block_type: 'cover', position: 0 });
    if (block.error) throw block.error;
  });

  test('Pitch opens only where there is a board, and the hub offers no dead link', async ({ page }) => {
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/studio?project=${boardId}&tab=library&section=pitch`);
    await expect(page.getByRole('heading', { name: 'Pitch', exact: true })).toBeVisible({ timeout: 20_000 });

    await page.goto(`/studio?project=${bareId}&tab=library&section=pitch`);
    await expect(page.getByRole('heading', { name: 'References & Media' })).toBeVisible({ timeout: 20_000 });

    await page.goto(`/projects/${boardId}`);
    await expect(page.getByRole('link', { name: 'EDIT BOARD' })).toBeVisible({ timeout: 20_000 });

    await page.goto(`/projects/${bareId}`);
    await expect(page.getByText('No pitch board yet')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('link', { name: /BUILD PITCH BOARD/ })).toHaveCount(0);
  });
});
