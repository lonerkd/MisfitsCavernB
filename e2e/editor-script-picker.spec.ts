import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// A project can hold more than one screenplay, and the person picks which one the editor opens: the picker is the
// header's SCRIPT chip, the address says which is open, the choice is remembered, and a long script's preview draws in pages.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const LONG = Array.from({ length: 400 }, (_, i) => `INT. PLACE ${i + 1} - DAY\n\nSomeone walks through room ${i + 1}.\n`).join('\n');

test.describe('Choosing the screenplay (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const me = { id: '', email: `pick.${TAG}@journey.test` };
  let projectId = '';
  let firstId = '';
  let longId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    me.id = (await stack.createUser({ email: me.email, password: PASSWORD, username: `pk${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Two scripts ${TAG}`, creator_id: me.id }).select('id').single()).data!.id;
    firstId = (await admin.from('scripts').insert({ title: 'Short film', content: 'INT. LAMP ROOM - NIGHT\n\nA lamp.\n', project_id: projectId, created_by: me.id, last_edited_by: me.id }).select('id').single()).data!.id;
    longId = (await admin.from('scripts').insert({ title: 'The feature', content: LONG, project_id: projectId, created_by: me.id, last_edited_by: me.id, updated_at: new Date(Date.now() + 60_000).toISOString() }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('the list opens the other screenplay, the address and the choice follow, and the preview draws a long one', async ({ page }) => {
    test.setTimeout(180_000);
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);

    await page.goto('/editor?view=write'); // the editor opens on Preview otherwise (3.70 S2); the text box is the write view
    // The script picker lives in the header identity block (PROJECT › SCRIPT).
    await expect(page.getByRole('button', { name: /^Project:/ })).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: /^Script:/ }).click();
    const list = page.getByRole('menu', { name: 'Switch script' });
    await expect(list.getByRole('menuitem', { name: /The feature/ })).toBeVisible();
    // Newest opens first; pick the short one.
    await list.getByRole('menuitem', { name: /Short film/ }).click();
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(/LAMP ROOM/, { timeout: 15_000 });
    await expect(page).toHaveURL(new RegExp(`script=${firstId}`));
    await page.getByRole('button', { name: /^Script: Short film/ }).click();
    await expect(page.getByRole('menu', { name: 'Switch script' }).getByRole('menuitem', { name: /Short film/ })).toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('Escape');

    // Away and back: it reopens the one that was chosen, not the newest.
    await page.goto('/studio');
    await page.goto('/editor?view=write');
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(/LAMP ROOM/, { timeout: 30_000 });

    // The long one: its preview comes up in pages.
    await page.getByRole('button', { name: /^Script:/ }).click();
    await page.getByRole('menu', { name: 'Switch script' }).getByRole('menuitem', { name: /The feature/ }).click();
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(/PLACE 400/, { timeout: 15_000 });
    await page.getByRole('tablist', { name: 'Editor view' }).getByRole('tab', { name: /^Preview/ }).click();
    // Pages far from the top are not laid out until near (content-visibility), so they are in the page but not "visible".
    await expect(page.getByText('Page 2', { exact: true }).first()).toBeAttached({ timeout: 15_000 });
    await expect(page.getByText('Page 7', { exact: true }).first()).toBeAttached();

    // Switching never writes one screenplay's words into the other (the sync used to apply the new text to the old script's shared doc).
    await page.waitForTimeout(3000);
    const short = (await admin.from('scripts').select('content').eq('id', firstId).single()).data!.content as string;
    const long = (await admin.from('scripts').select('content').eq('id', longId).single()).data!.content as string;
    expect(short).toContain('LAMP ROOM');
    expect(short).not.toContain('PLACE 400');
    expect(long).toContain('PLACE 400');
    expect(long).not.toContain('LAMP ROOM');
  });

  test('the rails resize and every tools tab is visible, Notes included (panels C1)', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?script=${longId}`);

    // Both drag edges exist and report their width.
    const toolsHandle = page.getByRole('separator', { name: 'Resize tools panel' });
    await expect(toolsHandle).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('separator', { name: 'Resize scenes panel' })).toBeVisible();
    const before = Number(await toolsHandle.getAttribute('aria-valuenow'));
    await toolsHandle.focus();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => Number(await toolsHandle.getAttribute('aria-valuenow'))).toBeGreaterThan(before);

    // All four tools tabs fit the rail: Notes is not scrolled out of sight.
    for (const name of [/Scene/, /Sound/, /Script/, /Notes/]) {
      await expect(page.getByRole('tab', { name })).toBeVisible();
    }
    // The analytics timeline covers the whole long script, not a clipped slice.
    await page.getByRole('tab', { name: /Script/ }).click();
    await page.getByRole('button', { name: 'Analytics' }).click();
    await expect(page.getByRole('group', { name: 'Scene timeline: all 400 scenes' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Script Health')).toHaveCount(0);
  });
});
