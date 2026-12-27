import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// The Things panel on the Studio overview, on the shared controls: the owner adds a track from its row, declares a kind of their
// own and a field for it, and both reach the database. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('The Things panel (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  test.use({ viewport: { width: 1280, height: 900 } });

  let admin: SupabaseClient;
  const email = `things.${TAG}@journey.test`;
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `things${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Things ${TAG}`, creator_id: userId, project_type: 'Music' }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('the owner adds a track, a kind of their own and a field for it', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}`);
    const track = page.getByLabel('Add track', { exact: true });
    await track.fill(`Night drive ${TAG}`, { timeout: 30_000 });
    await track.press('Enter');
    await expect.poll(async () => (await admin.from('project_items').select('label').eq('project_id', projectId).eq('kind', 'track')).data?.map((r) => r.label), { timeout: 20_000 })
      .toContain(`Night drive ${TAG}`);

    await page.getByLabel('A kind of your own').fill('Recipe');
    await page.getByRole('button', { name: 'Add kind' }).click();
    await expect.poll(async () => JSON.stringify((await admin.from('projects').select('settings').eq('id', projectId).single()).data?.settings ?? {}), { timeout: 20_000 })
      .toContain('Recipe');

    await page.getByText(/^Fields of recipes/).click();
    await page.getByLabel('New field for recipes').fill('Serves');
    await page.getByLabel('Field type').selectOption({ index: 1 });
    if (process.env.SHOTS) await page.getByText(/^Fields of recipes/).locator('xpath=ancestor::details[1]').screenshot({ path: `${process.env.SHOTS}/things-fields.png` });
    await page.getByRole('button', { name: 'Add field' }).click();
    await expect.poll(async () => JSON.stringify((await admin.from('projects').select('settings').eq('id', projectId).single()).data?.settings ?? {}), { timeout: 20_000 })
      .toContain('Serves');
  });
});
