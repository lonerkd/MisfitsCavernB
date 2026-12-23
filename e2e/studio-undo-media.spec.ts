import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// A library item with a stored file: Delete removes the row, Ctrl Z brings it back with its scene link, and the file was kept the
// whole time, so it still opens. Real data, no mocks. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const SCRIPT = 'INT. KITCHEN - DAY\n\nMAYA stirs a pot.\n';

test.describe('Undo of a library delete keeps the file (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId = '';
  let projectId = '';
  const email = `undomedia.${TAG}@journey.test`;
  const mediaId = randomUUID();
  const path = () => `${projectId}/${mediaId}/undo-${TAG}.png`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    userId = (await stack.createUser({ email, password: PASSWORD, username: `um${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Undo media ${TAG}`, creator_id: userId, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('scripts').insert({ title: 'Kitchen', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId });
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.storage.from('project-media').remove([path()]);
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('Delete from library, then Ctrl Z: the item, its scene link and its file are all back', async ({ page }) => {
    test.setTimeout(150_000);
    expect((await admin.storage.from('project-media').upload(path(), PNG, { contentType: 'image/png' })).error).toBeNull();
    const item = (await admin.from('media').insert({ id: mediaId, project_id: projectId, kind: 'image', title: 'Undo still', storage_path: path(), mime_type: 'image/png', size_bytes: PNG.length, created_by: userId }).select('id').single()).data!.id;
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}&tab=library`);
    // The Studio syncs the script's scenes when it opens; link the item to one, then look again.
    let sceneId = '';
    await expect.poll(async () => { sceneId = (await admin.from('scenes').select('id').eq('project_id', projectId).limit(1)).data?.[0]?.id ?? ''; return sceneId; }, { timeout: 30_000 }).not.toBe('');
    await admin.from('scene_media').insert({ project_id: projectId, scene_id: sceneId, media_id: item });
    await page.reload();
    await page.getByRole('button', { name: /^Undo still/ }).click();
    await page.getByRole('button', { name: /Delete from library/ }).click();
    await expect(page.getByText(/Ctrl\/⌘ Z brings it back/)).toBeVisible();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect.poll(async () => (await admin.from('media').select('id').eq('id', item)).data!.length, { timeout: 15_000 }).toBe(0);
    // The row is gone but the file is still there while Undo is on offer.
    expect((await admin.storage.from('project-media').download(path())).error).toBeNull();

    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    await expect(page.getByText(/^Undone: Deleted “Undo still”/)).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => (await admin.from('media').select('id').eq('id', item)).data!.length, { timeout: 15_000 }).toBe(1);
    expect((await admin.from('scene_media').select('scene_id').eq('media_id', item)).data).toHaveLength(1);
    expect((await admin.storage.from('project-media').download(path())).error).toBeNull();
    await expect(page.getByRole('button', { name: /^Undo still/ })).toBeVisible();
  });
});
