import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// A paperwork document's versions (BACKLOG 3.91): the owner adds two, approves one, removes one. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Document versions (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const owner = { id: '', email: `docver.${TAG}@journey.test` };
  let projectId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `docver${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `DocVer ${TAG}`, creator_id: owner.id, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('project_documents').insert({ project_id: projectId, title: 'Location agreement', kind: 'other', status: 'pending' });
  });
  test.afterAll(async () => { if (admin) await admin.from('projects').delete().eq('id', projectId); });

  for (const size of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    test(`add, approve and remove a version at ${size.width}px`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(size);
      await signInAs(page, { email: owner.email, password: PASSWORD });
      await page.goto('/studio?tab=production&view=paperwork');
      await chooseProject(page, projectId);
      await page.getByRole('button', { name: 'Edit Location agreement' }).click();
      const panel = page.getByRole('group', { name: 'Versions' });
      await expect(panel.getByText('No version is approved yet.')).toBeVisible({ timeout: 20_000 });
      for (const label of ['Draft one', 'Signed copy']) {
        await panel.getByRole('textbox', { name: 'Version label' }).fill(label);
        await panel.getByRole('button', { name: 'Add version' }).click();
        await expect(panel.getByText(label)).toBeVisible();
      }
      await panel.getByRole('listitem').filter({ hasText: 'Signed copy' }).getByRole('button', { name: 'Approve' }).click();
      await expect(panel.getByText(/Version 2 \(Signed copy\) is approved/)).toBeVisible();
      await page.screenshot({ path: `${process.env.SHOTS ?? '/tmp/shots2'}/document-versions-${size.width}.png`, fullPage: false });
      await panel.getByRole('listitem').filter({ hasText: 'Draft one' }).getByRole('button', { name: 'Remove' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
      await expect(panel.getByText('Draft one')).toHaveCount(0);
      await admin.from('document_versions').delete().neq('label', '');
    });
  }
});
