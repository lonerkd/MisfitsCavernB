import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// The owner's side of review (Share › Versions and review): save a version of a script with a label, and it is listed as a draft.
// Real data, no mocks. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Versions and review, the owner side (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let projectId = '';
  const email = `rvpanel.${TAG}@journey.test`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `rv${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Review ${TAG}`, creator_id: userId, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('scripts').insert({ title: 'Pilot', content: 'INT. KITCHEN - DAY\n\nMAYA stirs a pot.\n', project_id: projectId, created_by: userId, last_edited_by: userId });
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('save a labelled version, and it is listed as a draft', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}&tab=share`);
    await page.getByLabel('Label', { exact: true }).fill('Round 1');
    await page.getByRole('button', { name: 'Save version' }).click();
    await expect.poll(async () => (await admin.from('item_versions').select('label').eq('project_id', projectId)).data ?? [], { timeout: 20_000 }).toHaveLength(1);
    await expect(page.getByText('Round 1').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();
  });
});
