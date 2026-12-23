import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import { chromium } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// Ctrl Z outside a text box takes back the last thing done in the tool: here, a scene moved to another shoot day on the
// stripboard, and a scene's status. Real data, no mocks. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const SCRIPT = 'INT. KITCHEN - DAY\n\nMAYA stirs a pot.\n\nINT. GARAGE - NIGHT\n\nBEN sorts tools.\n';

test.describe('Undo outside the editor (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId = '';
  let projectId = '';
  const email = `undo.${TAG}@journey.test`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    userId = (await stack.createUser({ email, password: PASSWORD, username: `undo${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Undo ${TAG}`, creator_id: userId, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('scripts').insert({ title: 'Kitchen', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId });
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('Ctrl Z puts a moved scene back on its day, and a changed status back', async () => {
    test.setTimeout(120_000);
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email: email, password: PASSWORD });
      await page.goto('/studio?tab=production&view=schedule');
      await chooseProject(page, projectId);

      let scenes: Array<{ id: string }> = [];
      await expect.poll(async () => {
        scenes = ((await admin.from('scenes').select('id').eq('project_id', projectId).order('ordinal')).data ?? []) as typeof scenes;
        return scenes.length;
      }, { timeout: 30_000 }).toBe(2);
      await admin.from('scenes').update({ shoot_day: 1, status: 'planned' }).eq('project_id', projectId);
      await page.reload();

      const day = async () => (await admin.from('scenes').select('shoot_day').eq('id', scenes[0].id).single()).data!.shoot_day as number | null;
      const status = async () => (await admin.from('scenes').select('status').eq('id', scenes[0].id).single()).data!.status as string | null;

      // Move scene 1 to day 2 with the keyboard, then take it back.
      const strip = page.getByRole('listitem', { name: /^Scene 1,/ });
      await expect(strip).toBeVisible({ timeout: 30_000 });
      await strip.focus();
      await page.keyboard.press('Alt+ArrowRight');
      await expect.poll(day, { timeout: 15_000 }).toBe(2);
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      await page.keyboard.press('Control+z');
      await expect(page.getByText('Undone: Moved scene 1 to day 2')).toBeVisible({ timeout: 15_000 });
      await expect.poll(day, { timeout: 15_000 }).toBe(1);

      // Shift+Z puts the move back, and Ctrl Z takes it back again.
      await page.keyboard.press('Control+Shift+z');
      await expect(page.getByText('Redone: Moved scene 1 to day 2')).toBeVisible({ timeout: 15_000 });
      await expect.poll(day, { timeout: 15_000 }).toBe(2);
      await page.keyboard.press('Control+z');
      await expect.poll(day, { timeout: 15_000 }).toBe(1);

      // Change its status, then take that back.
      await page.getByRole('button', { name: /^Scene 1 is planned/ }).click();
      await expect.poll(status, { timeout: 15_000 }).not.toBe('planned');
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      await page.keyboard.press('Control+z');
      await expect.poll(status, { timeout: 15_000 }).toBe('planned');

      // A newer change elsewhere is never overwritten: move scene 1 on, change it behind the page's back, then undo.
      await strip.focus();
      await page.keyboard.press('Alt+ArrowRight');
      await expect.poll(day, { timeout: 15_000 }).toBe(2);
      await admin.from('scenes').update({ shoot_day: 3 }).eq('id', scenes[0].id);
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      await page.keyboard.press('Control+z');
      await expect(page.getByText(/Could not undo .*changed since/)).toBeVisible({ timeout: 15_000 });
      expect(await day()).toBe(3);

      // Nothing is left to undo here: the key does nothing and no toast claims otherwise.
      await page.keyboard.press('Control+z');
      await expect(page.getByText(/^Undone:/)).toHaveCount(0);
    } finally {
      await browser.close();
    }
  });

  test('Ctrl Z brings a deleted budget line back with its fringe and the expense that pointed at it', async () => {
    test.setTimeout(120_000);
    const line = (await admin.from('budget_items').insert({ project_id: projectId, category: 'Undo lens kit', amount: 800 }).select('id').single()).data!.id;
    const fringe = (await admin.from('budget_fringes').insert({ project_id: projectId, name: 'Undo pension', percent: 5 }).select('id').single()).data!.id;
    await admin.from('budget_item_fringes').insert({ project_id: projectId, budget_item_id: line, fringe_id: fringe });
    const spend = (await admin.from('expenses').insert({ project_id: projectId, description: 'Undo lens', amount: 40, budget_item_id: line }).select('id').single()).data!.id;
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
    try {
      await signInAs(page, { email, password: PASSWORD });
      await page.goto(`/studio?project=${projectId}&tab=production&view=money`);
      await page.getByRole('button', { name: 'Delete Undo lens kit' }).click();
      await expect(page.getByText(/Ctrl\/⌘ Z brings it back/)).toBeVisible();
      await page.getByRole('button', { name: 'CONFIRM' }).click();
      await expect.poll(async () => (await admin.from('budget_items').select('id').eq('id', line)).data!.length, { timeout: 15_000 }).toBe(0);
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      await page.keyboard.press('Control+z');
      await expect(page.getByText(/^Undone: Deleted the budget line/)).toBeVisible({ timeout: 15_000 });
      await expect.poll(async () => (await admin.from('budget_items').select('id').eq('id', line)).data!.length, { timeout: 15_000 }).toBe(1);
      expect((await admin.from('budget_item_fringes').select('fringe_id').eq('budget_item_id', line)).data).toHaveLength(1);
      expect((await admin.from('expenses').select('budget_item_id').eq('id', spend).single()).data!.budget_item_id).toBe(line);
      await expect(page.getByRole('button', { name: 'Delete Undo lens kit' })).toBeVisible();

      // Shift+Z deletes the restored line again, and Ctrl Z still brings it back whole.
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      await page.keyboard.press('Control+Shift+z');
      await expect(page.getByText(/^Redone: Deleted the budget line/)).toBeVisible({ timeout: 15_000 });
      await expect.poll(async () => (await admin.from('budget_items').select('id').eq('id', line)).data!.length, { timeout: 15_000 }).toBe(0);
      await expect(page.getByRole('button', { name: 'Delete Undo lens kit' })).toHaveCount(0);
      await page.keyboard.press('Control+z');
      await expect.poll(async () => (await admin.from('budget_items').select('id').eq('id', line)).data!.length, { timeout: 15_000 }).toBe(1);
      // The line is put back first and its fringe link right after (undo-rows restores parent, then children): wait for the
      // whole restore, as the first Undo above does through its "Undone:" notice.
      await expect.poll(async () => (await admin.from('budget_item_fringes').select('fringe_id').eq('budget_item_id', line)).data!.length, { timeout: 15_000 }).toBe(1);
    } finally {
      await browser.close();
    }
  });
});
