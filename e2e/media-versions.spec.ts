import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// A library item's versions: the owner adds two, approves one, and the approval is stored; a reload still shows it. Real data, no
// mocks. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Media versions and their approval (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId = '';
  let projectId = '';
  let mediaId = '';
  const email = `mediaver.${TAG}@journey.test`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    userId = (await stack.createUser({ email, password: PASSWORD, username: `mv${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Versions ${TAG}`, creator_id: userId, status: 'pre-production' }).select('id').single()).data!.id;
    mediaId = (await admin.from('media').insert({ project_id: projectId, kind: 'link', title: `Poster ${TAG}`, external_url: 'https://example.com/poster', created_by: userId }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('media').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('add two versions, approve one, and it is still approved after a reload', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}&tab=library`);
    await page.getByRole('button', { name: new RegExp(`^Poster ${TAG}`) }).click();
    for (const label of ['Rough', 'Final']) {
      await page.getByLabel('Version label').fill(label);
      await page.getByRole('button', { name: 'Add version' }).click();
      await expect(page.getByText(new RegExp(`v\\d · ${label}`))).toBeVisible({ timeout: 15_000 });
    }
    await page.getByRole('button', { name: 'Approve' }).last().click();
    await expect.poll(async () => (await admin.from('media_versions').select('label, approved_by').eq('media_id', mediaId).not('approved_at', 'is', null)).data ?? [], { timeout: 15_000 }).toHaveLength(1);
    await page.reload();
    await page.getByRole('button', { name: new RegExp(`^Poster ${TAG}`) }).click();
    await expect(page.getByText(/is approved\./)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Withdraw' })).toHaveCount(1);
  });
});
