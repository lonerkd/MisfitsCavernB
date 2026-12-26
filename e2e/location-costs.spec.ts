import { chromium } from '@playwright/test';
import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';

// Location costs on the budget (Studio › Production › Money): a place's cost from Locations is written to the budget as one
// `Locations · name` line filed under 2400 Locations, kept in step on a second write, and removed when the cost goes
// (BACKLOG 4.6). No migration: ordinary budget_items. Opt-in: E2E_LOCAL_STACK=1 (see e2e/support/stack.ts).
test.describe('Location costs in Studio › Money (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let me: QaUser;
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    me = await stack.createUser({ label: 'loccost' });
    projectId = (await stack.createProject(me, { title: `LocCost ${stack.tag}`, status: 'pre-production' })).id;
    const seeded = await stack.admin.from('project_locations').insert([
      { project_id: projectId, name: 'HARBOR DINER', cost: 300, created_by: me.id },
      { project_id: projectId, name: 'OLD PIER', cost: 90, created_by: me.id },
      { project_id: projectId, name: 'ROOF', created_by: me.id },
    ]);
    expect(seeded.error).toBeNull();
  });

  test('writes, updates and removes the location lines, and names a place with no cost', async ({ stack }) => {
    test.setTimeout(120_000);
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
    const page = await ctx.newPage();
    const lines = async () => {
      const r = await stack.admin.from('budget_items').select('category, amount, description').eq('project_id', projectId).like('category', 'Locations · %').order('category');
      expect(r.error).toBeNull();
      return (r.data ?? []).map((l) => [l.category, Number(l.amount), l.description]);
    };
    try {
      await stack.signIn(page, me);
      await page.goto(`/studio?project=${projectId}&tab=production&view=money`);
      const section = page.getByTestId('location-costs');
      await section.waitFor({ timeout: 30_000 });
      await expect(section).toContainText('$390');
      await expect(section).toContainText('No cost yet: ROOF');
      expect(await lines()).toEqual([]);

      await section.getByRole('button', { name: 'Write to the budget' }).click();
      await expect.poll(lines).toEqual([['Locations · HARBOR DINER', 300, 'Locations'], ['Locations · OLD PIER', 90, 'Locations']]);

      // The cost changes on Locations; writing again updates in place and removes the place that lost its cost.
      await stack.admin.from('project_locations').update({ cost: 450 }).eq('project_id', projectId).eq('name', 'HARBOR DINER');
      await stack.admin.from('project_locations').update({ cost: null }).eq('project_id', projectId).eq('name', 'OLD PIER');
      await expect(section).toContainText('$450');
      await section.getByRole('button', { name: 'Write to the budget' }).click();
      await expect.poll(lines).toEqual([['Locations · HARBOR DINER', 450, 'Locations']]);

      await page.screenshot({ path: 'test-results/location-costs.png', fullPage: true });
    } finally { await ctx.close(); await browser.close(); }
  });
});
