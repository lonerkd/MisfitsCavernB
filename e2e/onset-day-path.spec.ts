import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chromium } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// On set says what to do next on the shoot day, read from the data: the call sheet sent, then the clock the crew tap
// (Project OS, the shoot-day path). Real browser, real local Supabase. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const pad = (n: number) => String(n).padStart(2, '0');
const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

test.describe('On set shows the shoot day’s path (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId = '';
  let projectId = '';
  const email = `daypath.${TAG}@journey.test`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    userId = (await stack.createUser({ email, password: PASSWORD, username: `daypath${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Path ${TAG}`, creator_id: userId, status: 'production' }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('the next step follows the call sheet and the crew call', async ({ stack }) => {
    test.setTimeout(150_000);
    const sheet = (await admin.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: local(new Date()) }).select('id').single()).data!.id;
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email, password: PASSWORD });
      await page.goto('/studio?tab=production&view=onset');
      const picker = page.getByLabel('Active project');
      await picker.waitFor();
      if ((await picker.inputValue()) !== projectId) await picker.selectOption(projectId);
      await page.goto('/studio?tab=production&view=onset');

      const path = page.getByTestId('day-path');
      await expect(path).toContainText('Next: Send the call sheet', { timeout: 30_000 });

      // Sent: the next step is the crew call, and tapping Crew call moves it on again.
      // Issued the way the app does it: the owner calls issue_call_sheet() (a direct write is refused by the database).
      const asOwner = stack.anonClient();
      expect((await asOwner.auth.signInWithPassword({ email, password: PASSWORD })).error).toBeNull();
      expect((await asOwner.rpc('issue_call_sheet', { p_sheet: sheet })).error).toBeNull();
      // The day reads the sheet on load; a reload makes the check about the path, not about a realtime delivery under CI load.
      await page.reload();
      await expect(path).toContainText('Next: Crew call', { timeout: 60_000 });
      await page.getByRole('button', { name: /Crew call/ }).first().click();
      await expect(path).toContainText('Next: First roll', { timeout: 30_000 });
    } finally { await ctx.close(); await browser.close(); }
  });

  test('a card offloaded today proves today’s backup; an undated older entry does not', async () => {
    test.setTimeout(150_000);
    const project = (await admin.from('projects').insert({ title: `Cards ${TAG}`, creator_id: userId, status: 'production' }).select('id').single()).data!.id;
    try {
      await admin.from('call_sheets').insert({ project_id: project, shoot_day: 1, shoot_date: local(new Date()) });
      // An entry from before offloads were dated: it cannot prove any day.
      await admin.from('production_records').insert({ project_id: project, kind: 'mediaOffloads', item_id: 'mo-old', data: { card: 'Old card', camera: '', size: '', checksum: 'abc', destination: '', status: 'verified' } });
      const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await ctx.newPage();
      try {
        await signInAs(page, { email, password: PASSWORD });
        const open = async (view: string) => {
          await page.goto(`/studio?tab=production&view=${view}`);
          const picker = page.getByLabel('Active project');
          await picker.waitFor();
          if ((await picker.inputValue()) !== project) { await picker.selectOption(project); await page.goto(`/studio?tab=production&view=${view}`); }
        };
        const path = page.getByTestId('day-path');
        await open('onset');
        await expect(path).toContainText('carry no date', { timeout: 30_000 });

        await open('mediaoffload');
        await page.getByPlaceholder('Card 3').fill('Card A1');
        await page.getByRole('button', { name: /Log/ }).click();
        await expect(page.getByText(local(new Date())).first()).toBeVisible({ timeout: 15_000 });

        await open('onset');
        await expect(path).toContainText('1 of 1 card still wait for a checksum', { timeout: 30_000 });

        await open('mediaoffload');
        await page.locator('li', { hasText: 'Card A1' }).getByRole('slider', { name: /Status of Card A1/ }).click(); // pending → verified
        await open('onset');
        await expect(path).toContainText('1 card logged and verified', { timeout: 30_000 });
      } finally { await ctx.close(); await browser.close(); }
    } finally { await admin.from('projects').delete().eq('id', project); }
  });
});
