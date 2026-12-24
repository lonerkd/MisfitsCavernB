import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import { chromium } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The editor puts the caret back after it reshapes the text itself (an opening parenthesis becomes a pair, a
// Tab cycles the line). The next key must land at the caret, not at the end of the script, even when it is
// pressed at once. Real data, no mocks. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const BASE = 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n\nEXT. PIER - DAY\n\nBoats come in.\n';

test.describe('Caret after the editor reshapes the text (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId = '';
  let projectId = '';
  let scriptId = '';
  const email = `caret.${TAG}@journey.test`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    userId = (await stack.createUser({ email, password: PASSWORD, username: `caret${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Caret ${TAG}`, creator_id: userId }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Kitchen', content: BASE, project_id: projectId, created_by: userId, last_edited_by: userId }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('typing straight after "(" lands inside the pair, wherever the caret was', async () => {
    test.setTimeout(120_000);
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email: email, password: PASSWORD });
      await page.goto('/studio');
      await chooseProject(page, projectId);
      await page.goto(`/editor?view=write&script=${scriptId}`);
      const script = page.getByRole('textbox', { name: 'Script', exact: true });
      await expect(script).toHaveValue(BASE, { timeout: 30_000 });

      for (let round = 1; round <= 12; round++) {
        // The caret goes just before "Still up." each time, wherever the last round left things.
        await script.evaluate((el) => { const t = el as HTMLTextAreaElement; const n = t.value.indexOf('Still up.'); t.focus(); t.setSelectionRange(n, n); });
        // No delay between keys: the next key is already on its way when the editor reshapes the text.
        await page.keyboard.type('(abc', { delay: 0 });
        const v = await script.inputValue();
        expect(v.endsWith('Boats come in.\n'), `a key landed at the end of the script: ${JSON.stringify(v.slice(-12))}`).toBe(true);
        expect(v.split('(abc').length - 1, v).toBe(round);
      }
    } finally { await ctx.close(); await browser.close(); }
  });

  test('a hyphenated place is suggested whole', async ({ page }) => {
    test.setTimeout(120_000);
    const content = 'INT. DRIVE-IN - NIGHT\n\nMAYA\nPark here.\n';
    const id = (await admin.from('scripts').insert({ title: 'Drive-in', content, project_id: projectId, created_by: userId, last_edited_by: userId }).select('id').single()).data!.id;
    await page.setViewportSize({ width: 1600, height: 900 });
    await signInAs(page, { email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?view=write&script=${id}`);
    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(script).toHaveValue(content, { timeout: 30_000 });

    await script.evaluate((el) => { const t = el as HTMLTextAreaElement; t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
    await page.keyboard.type('\nEXT. DRI');
    await expect(page.getByRole('option')).toHaveText(['DRIVE-IN']);
    await page.keyboard.press('Enter');
    await expect(script).toHaveValue(`${content}\nEXT. DRIVE-IN`);
    // The same after a combined prefix.
    await page.keyboard.type('\n\nINT./EXT. DRI');
    await expect(page.getByRole('option')).toHaveText(['DRIVE-IN']);
    await page.keyboard.press('Enter');
    await expect(script).toHaveValue(`${content}\nEXT. DRIVE-IN\n\nINT./EXT. DRIVE-IN`);
  });
});
