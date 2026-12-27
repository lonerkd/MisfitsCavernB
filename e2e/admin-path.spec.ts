import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// Admin › Path in a real browser against a local stack: an admin retitles a Guide step and changes when a milestone counts as done;
// the project's Guide shows both on its next load; "Put the shipped rule back" undoes them; a person who is not an admin is
// sent away. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Admin › Path (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const boss = { id: '', email: `path-admin.${TAG}@journey.test` };
  const plain = { id: '', email: `path-plain.${TAG}@journey.test` };
  let projectId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    boss.id = (await stack.createUser({ email: boss.email, password: PASSWORD, username: `pboss${TAG}` })).id;
    plain.id = (await stack.createUser({ email: plain.email, password: PASSWORD, username: `pplain${TAG}` })).id;
    await admin.from('profiles').update({ is_admin: true }).eq('id', boss.id);
    await admin.from('profiles').update({ ui_prefs: { guide: { hours: 8, experience: 'some', team: 'small', workflow: 'short' } } }).eq('id', boss.id);
    projectId = (await admin.from('projects').insert({ title: `Pathed ${TAG}`, creator_id: boss.id, status: 'concept', project_type: 'Short Film' }).select('id').single()).data!.id;
    await admin.from('media').insert({ project_id: projectId, user_id: boss.id, type: 'image', url: 'https://example.com/a.jpg', title: 'a' }).then(() => undefined, () => undefined);
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('path_rules').delete().neq('key', '');
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('an admin edits a step and a milestone, the Guide follows, and the shipped rule comes back', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: boss.email, password: PASSWORD });
    await page.goto('/admin/path');
    await expect(page.getByRole('heading', { name: 'The Path’s rules' })).toBeVisible({ timeout: 30_000 });

    // A milestone: the logline's words.
    const logline = page.getByRole('listitem').filter({ hasText: 'Write the logline' }).first();
    await logline.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit Write the logline' });
    await form.getByRole('textbox', { name: 'Label', exact: true }).fill('Say it in one line');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved. Every project reads it from the next page load.')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'Say it in one line' }).getByText('Edited')).toBeVisible();
    await expect.poll(async () => (await admin.from('path_rules').select('patch').eq('key', 'milestone:logline').maybeSingle()).data?.patch).toEqual({ label: 'Say it in one line' });

    // A step: retitle one the short film's guide has.
    await page.getByRole('tab', { name: /^Guide steps/ }).click();
    const draft = page.getByRole('listitem').filter({ hasText: 'Finish a full draft' }).first();
    await draft.getByRole('button', { name: 'Edit' }).click();
    const stepForm = page.getByRole('form', { name: /^Edit Finish a full draft/ });
    await stepForm.getByRole('textbox', { name: 'Title', exact: true }).fill('Draft it fast');
    await stepForm.getByRole('button', { name: 'Save' }).click();
    await expect.poll(async () => (await admin.from('path_rules').select('patch').eq('key', 'step:draft').maybeSingle()).data?.patch).toEqual({ title: 'Draft it fast' });

    // The project's Guide reads both.
    await page.goto(`/projects/${projectId}#guide`);
    const guide = page.locator('#guide');
    await expect(guide.getByRole('switch', { name: /^Draft it fast/ })).toBeAttached({ timeout: 30_000 });
    // The milestone's words show on the project page's phase panel (a Guide step keeps its own title).
    await expect(page.getByText('Say it in one line').first()).toBeAttached();

    // Put the shipped rules back.
    await page.goto('/admin/path');
    const edited = page.getByRole('listitem').filter({ hasText: 'Say it in one line' });
    await edited.getByRole('button', { name: 'Edit' }).click();
    await page.getByRole('form', { name: 'Edit Say it in one line' }).getByRole('button', { name: 'Put the shipped rule back' }).click();
    await expect(page.getByText('The shipped rule is back')).toBeVisible();
    await expect.poll(async () => (await admin.from('path_rules').select('key').eq('key', 'milestone:logline')).data).toEqual([]);
  });

  test('an admin changes a milestone\'s condition with the pickers', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: boss.email, password: PASSWORD });
    await page.goto('/admin/path');
    await expect(page.getByRole('heading', { name: 'The Path’s rules' })).toBeVisible({ timeout: 30_000 });
    const row = page.getByRole('listitem').filter({ hasText: 'Write the logline' }).first();
    await row.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit Write the logline' });
    const how = form.getByRole('combobox', { name: 'Compared how' }).first();
    await how.selectOption({ label: 'is at least' });
    await form.getByRole('button', { name: 'Add a condition' }).click();
    await expect(form.getByRole('combobox', { name: 'Compared how' })).toHaveCount(2);
    await expect(form.getByRole('combobox', { name: 'Join the conditions with' })).toBeVisible();
    if (process.env.SHOTS) await form.screenshot({ path: `${process.env.SHOTS}/condition-editor.png` });
    await form.getByRole('button', { name: 'Remove' }).last().click();
    await expect(form.getByRole('combobox', { name: 'Compared how' })).toHaveCount(1);
    await form.getByRole('button', { name: 'Save' }).click();
    await expect.poll(async () => JSON.stringify((await admin.from('path_rules').select('patch').eq('key', 'milestone:logline').maybeSingle()).data?.patch ?? {})).toContain('"gte"');
    await admin.from('path_rules').delete().eq('key', 'milestone:logline');
  });

  test('a person who is not an admin does not get the screen', async ({ page }) => {
    await signInAs(page, { email: plain.email, password: PASSWORD });
    await page.goto('/admin/path');
    // The proxy sends a non-admin home: wait for that, so the absence below is read on a loaded page.
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).toBe('/');
    await expect(page.getByRole('heading', { name: 'The Path’s rules' })).toHaveCount(0);
  });
});
