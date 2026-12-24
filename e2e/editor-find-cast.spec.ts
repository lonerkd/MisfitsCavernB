import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// Two things the editor page did itself, now in hooks (editor-page-apart):
// find & replace over the script, and casting a character from the Character
// Bible. Guards the move. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = `${Date.now().toString(36)}${randomUUID().slice(0, 4)}`; // parallel repeats must not share accounts
const BASE = 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n\nMAYA\nStill here.\n';

test.describe.serial('Editor find & replace and casting (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const me = { id: '', email: `fc.${TAG}@journey.test` };
  const actor = { id: '', username: `actor${TAG}` };
  let projectId = '';
  let scriptId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    me.id = (await stack.createUser({ email: me.email, password: PASSWORD, username: `fc${TAG}` })).id;
    actor.id = (await stack.createUser({ email: `act.${TAG}@journey.test`, password: PASSWORD, username: actor.username })).id;
    projectId = (await admin.from('projects').insert({ title: `FindCast ${TAG}`, creator_id: me.id }).select('id').single()).data!.id;
    await admin.from('project_crew').insert({ project_id: projectId, user_id: actor.id, craft: 'Actor', status: 'confirmed' });
    scriptId = (await admin.from('scripts').insert({ title: 'Kitchen', content: BASE, project_id: projectId, created_by: me.id, last_edited_by: me.id }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('created_by', me.id);
    await admin.from('projects').delete().eq('id', projectId);
    for (const id of [me.id, actor.id]) if (id) await admin.auth.admin.deleteUser(id);
  });

  async function openEditor(page: import('@playwright/test').Page) {
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?view=write&script=${scriptId}`);
    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(script).toBeVisible({ timeout: 30_000 });
    return script;
  }

  test('find & replace: counts the matches, replaces one, then all, and saves', async ({ page }) => {
    test.setTimeout(120_000);
    const script = await openEditor(page);
    await expect(script).toHaveValue(BASE, { timeout: 30_000 });

    await script.click();
    await page.keyboard.press('Control+f');
    await page.getByPlaceholder('Find...').fill('Still');
    await page.getByPlaceholder('Replace...').fill('Awake');
    await expect(page.getByText(/^2\b/).first()).toBeVisible(); // two matches counted

    await page.getByRole('button', { name: 'Replace', exact: true }).click();
    await expect(script).toHaveValue(BASE.replace('Still', 'Awake'));
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(script).toHaveValue(BASE.replace(/Still/g, 'Awake'));
    await expect.poll(async () => (await admin.from('scripts').select('content').eq('id', scriptId).single()).data!.content, { timeout: 20_000 }).toBe(BASE.replace(/Still/g, 'Awake'));
  });

  test('casting: choose who plays a character in the Character Bible, and clear it', async ({ page }) => {
    test.setTimeout(120_000);
    const script = await openEditor(page);
    await expect(script).toBeVisible();

    await page.getByRole('button', { name: 'Characters', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Open MAYA' })).toBeVisible();
    await page.getByRole('button', { name: 'Open MAYA' }).click();
    await expect(page.getByRole('button', { name: "Jump to MAYA's first line" })).toBeVisible();
    await page.getByRole('combobox', { name: 'Cast as' }).selectOption({ label: actor.username });
    await expect(page.getByText(`Playing: ${actor.username}`)).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => (await admin.from('character_castings').select('crew_user_id').eq('project_id', projectId).eq('character_name', 'MAYA')).data?.[0]?.crew_user_id ?? null).toBe(actor.id);

    await page.getByRole('combobox', { name: 'Cast as' }).selectOption({ label: '— Not cast —' });
    await expect(page.getByText(`Playing: ${actor.username}`)).toHaveCount(0);
    await expect.poll(async () => (await admin.from('character_castings').select('id').eq('project_id', projectId).eq('character_name', 'MAYA')).data?.length ?? 0).toBe(0);
  });
  test('cue card: caret on a cue offers Bible and First line verbs (3.70)', async ({ page }) => {
    test.setTimeout(120_000);
    const script = await openEditor(page);
    await script.click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('button', { name: 'Open MAYA in the Character Bible' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Open MAYA in the Character Bible' }).click();
    await expect(page.getByRole('combobox', { name: 'Cast as' })).toBeVisible();
  });
  test('preview lines carry jump anchors, so a jump can stay in Preview (3.70)', async ({ page }) => {
    test.setTimeout(120_000);
    await openEditor(page);
    await page.goto(`/editor?script=${scriptId}`);
    await expect(page.locator('[data-preview-line="2"]')).toBeVisible({ timeout: 30_000 });
    // The view switch is a TabStrip (3.70 S3): Preview is the selected tab.
    await expect(page.getByRole('tablist', { name: 'Editor view' }).getByRole('tab', { name: /Preview/, selected: true })).toBeVisible();
  });
});
