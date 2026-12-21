import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// P3 (backlog 3.58): the guide's step for a Production tool is said at the top of that tool, and can be put away from there.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe.serial('Guidance inside a production tool (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const owner = { id: '', email: `tg-owner.${TAG}@journey.test` };
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `tgowner${TAG}` })).id;
    await admin.from('profiles').update({ ui_prefs: { guide: { hours: 8, experience: 'some', team: 'small' } } }).eq('id', owner.id);
    projectId = (await admin.from('projects').insert({ title: `Tool guide ${TAG}`, creator_id: owner.id, status: 'pre-production', project_type: 'Short Film', description: 'A keeper hears a ship.' }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (admin && projectId) await admin.from('projects').delete().eq('id', projectId);
    if (admin && owner.id) await admin.auth.admin.deleteUser(owner.id);
  });

  test('Money shows the budget step, and muting the project from the tool puts it away', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto(`/studio?tab=production&view=money&project=${projectId}`);
    const note = page.getByTestId('tool-guidance');
    await expect(note).toBeVisible({ timeout: 40_000 });
    await expect(note).toContainText('Set a budget');
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/tool-guidance.png` });
    await note.getByRole('button', { name: 'Mute for this project' }).click();
    await expect(note).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('tool-guidance')).toHaveCount(0);
  });

  test('the Post and Share tabs say their own step too', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });
    // The earlier test muted the project's guidance; open it again for this one.
    await admin.from('projects').update({ status: 'post-production', settings: { guidanceOff: false } }).eq('id', projectId);
    await admin.from('profiles').update({ ui_prefs: { guide: { hours: 8, experience: 'some', team: 'small' }, guidance: {} } }).eq('id', owner.id);
    await page.goto(`/studio?tab=post&project=${projectId}`);
    const note = page.getByTestId('tool-guidance');
    await expect(note).toBeVisible({ timeout: 40_000 });
    await expect(note).toContainText('Guide ·');
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/tool-guidance-post.png` });
    await page.goto(`/studio?tab=share&project=${projectId}`);
    await expect(page.getByTestId('tool-guidance')).toBeVisible({ timeout: 40_000 });
    await expect(page.getByTestId('tool-guidance')).toContainText('Share it');
  });
});
