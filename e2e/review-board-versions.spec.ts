import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// Versions and review, a board's two versions side by side (BACKLOG 3.80 H): the list of changes gains a picture, each card a box,
// so what came, went and moved is seen as well as read. Real rows, no mocks. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('A board\'s two versions side by side (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let projectId = '';
  let boardId = '';
  const email = `rvboard.${TAG}@journey.test`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const me = await stack.createUser({ email, password: PASSWORD, username: `rvb${TAG}` });
    projectId = (await admin.from('projects').insert({ title: `Board review ${TAG}`, creator_id: me.id, status: 'pre-production' }).select('id').single()).data!.id;
    boardId = (await admin.from('mood_boards').insert({ project_id: projectId, name: 'Look', template: 'free', created_by: me.id }).select('id').single()).data!.id;
    // The database snapshots the real board when a version is saved, so seed real cards and save twice.
    const put = async (note: string, x: number, y: number) => (await admin.from('mood_board_items').insert({ board_id: boardId, project_id: projectId, note, x, y, w: 20, created_by: me.id }).select('id').single()).data!.id as string;
    await put('alpha', 5, 5);
    const beta = await put('beta', 40, 5);
    const gamma = await put('gamma', 5, 50);
    const save = (label: string) => admin.from('item_versions').insert({ project_id: projectId, board_id: boardId, status: 'draft', snapshot: '', label, created_by: me.id });
    expect((await save('First')).error).toBeNull();
    await admin.from('mood_board_items').update({ x: 60 }).eq('id', beta);
    await admin.from('mood_board_items').delete().eq('id', gamma);
    await put('delta', 40, 50);
    expect((await save('Second')).error).toBeNull();
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('item_versions').delete().eq('project_id', projectId);
    await admin.from('mood_boards').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('version 2 shows both versions as boxes, with what came, went and moved marked', async ({ page }) => {
    test.setTimeout(90_000);
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}&tab=share`);
    await page.getByText('What changed since version 1').click();
    await expect(page.getByRole('img', { name: 'Version 1: 3 cards' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Version 2: 3 cards' })).toBeVisible();
    await expect(page.locator('rect[data-status="added"]')).toHaveCount(1);
    await expect(page.locator('rect[data-status="removed"]')).toHaveCount(1);
    await expect(page.getByText('1 added (green), 1 taken off (red, dashed), 1 changed (accent).')).toBeVisible();
    await expect(page.getByText(/Added .*delta/)).toBeVisible();
  });
});
