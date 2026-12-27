import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// A thing a project keeps (here a music project's track) opened from the Things panel on the Studio overview: its card edits
// the typed fields, the name and a field of the writer's own, and the save reaches the row. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('The item editor (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  test.use({ viewport: { width: 1280, height: 900 } });

  let admin: SupabaseClient;
  const email = `itemed.${TAG}@journey.test`;
  let projectId = '';
  let itemId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `itemed${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Item editor ${TAG}`, creator_id: userId, project_type: 'Music' }).select('id').single()).data!.id;
    itemId = (await admin.from('project_items').insert({ project_id: projectId, kind: 'track', label: `Night drive ${TAG}`, fields: { key: 'A minor' }, created_by: userId }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('a track card edits its name, a typed field and a field of its own, and saves them', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}`);
    await page.getByRole('button', { name: new RegExp(`Night drive ${TAG}`) }).click({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Edit details' }).click({ timeout: 20_000 });
    const form = page.getByRole('form', { name: `Edit Night drive ${TAG}` });
    await expect(form).toBeVisible({ timeout: 20_000 });
    await form.getByLabel('Tempo (BPM)').fill('92');
    await form.getByLabel('Status').selectOption('Demoed');
    await form.getByLabel('A field of your own').fill('Mood');
    await form.getByRole('button', { name: 'Add' }).click();
    await form.getByRole('textbox', { name: /^Mood/ }).fill('Late and wet');
    if (process.env.SHOTS) await form.screenshot({ path: `${process.env.SHOTS}/item-editor.png` });
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(async () => (await admin.from('project_items').select('fields').eq('id', itemId).single()).data?.fields, { timeout: 20_000 })
      .toMatchObject({ key: 'A minor', bpm: 92, status: 'Demoed', mood: 'Late and wet' });
  });
});
