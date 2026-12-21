import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// A board nobody has split into days would offer one "Day 1" sheet for every scene: the call sheets panel says so.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const SCRIPT = 'INT. HARBOR - NIGHT\n\nMAYA waits by the water.\n\nEXT. PIER - DAY\n\nMAYA walks out to the end.\n';

test.describe('Call sheets on an unsplit board (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const owner = { id: '', email: `us-owner.${TAG}@journey.test`, name: `usowner${TAG}` };
  let projectId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: owner.name })).id;
    projectId = (await admin.from('projects').insert({ title: `Unsplit ${TAG}`, creator_id: owner.id, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('scripts').insert({ title: 'Harbor', content: SCRIPT, project_id: projectId, created_by: owner.id, last_edited_by: owner.id });
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
    if (owner.id) await admin.auth.admin.deleteUser(owner.id);
  });

  test('two scenes on day 1 read as not split yet', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/studio?tab=production&view=schedule');
    await chooseProject(page, projectId);
    const note = page.getByTestId('unsplit-note');
    await expect(note).toBeVisible({ timeout: 40_000 });
    await expect(note).toContainText('Every scene is still on day 1');
    if (process.env.E2E_SHOTS) await note.locator('xpath=ancestor::div[1]').screenshot({ path: `${process.env.E2E_SHOTS}/unsplit-note.png` });
  });
});
