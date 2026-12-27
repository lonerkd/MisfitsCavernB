import { chromium } from '@playwright/test';
import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';

// Equipment rental on the budget (Studio › Production › Money): a Gear item's rental cost is written to the budget as one
// `Equipment · item` line filed under 2300 Equipment, kept in step on a second write, and removed when the cost goes (BACKLOG 4.6).
// No migration: Gear is a production record and the lines are ordinary budget_items. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Equipment rental in Studio › Money (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let me: QaUser;
  let projectId = '';

  const gear = (id: string, item: string, cost: number | null, createdBy: string, project: string) => ({
    project_id: project, kind: 'gear', item_id: id, created_by: createdBy,
    data: { id, item, category: 'camera', owner: 'Rental house', status: 'needed', cost },
  });

  test.beforeAll(async ({ stack }) => {
    me = await stack.createUser({ label: 'gearcost' });
    projectId = (await stack.createProject(me, { title: `GearCost ${stack.tag}`, status: 'pre-production' })).id;
    const seeded = await stack.admin.from('production_records').insert([
      gear('g-1', 'Camera kit', 300, me.id, projectId), gear('g-2', 'Light kit', 90, me.id, projectId), gear('g-3', 'Dolly', null, me.id, projectId),
    ]);
    expect(seeded.error).toBeNull();
  });

  test('writes, updates and removes the equipment lines, and names an item with no cost', async ({ stack }) => {
    test.setTimeout(120_000);
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
    const page = await ctx.newPage();
    const lines = async () => {
      const r = await stack.admin.from('budget_items').select('category, amount, description').eq('project_id', projectId).like('category', 'Equipment · %').order('category');
      expect(r.error).toBeNull();
      return (r.data ?? []).map((l) => [l.category, Number(l.amount), l.description]);
    };
    try {
      await stack.signIn(page, me);
      await page.goto(`/studio?project=${projectId}&tab=production&view=money`);
      const section = page.getByTestId('gear-costs');
      await section.waitFor({ timeout: 30_000 });
      await expect(section).toContainText('$390');
      await expect(section).toContainText('No cost yet: Dolly');
      expect(await lines()).toEqual([]);

      await section.getByRole('button', { name: 'Write to the budget' }).click();
      await expect.poll(lines).toEqual([['Equipment · Camera kit', 300, 'Equipment'], ['Equipment · Light kit', 90, 'Equipment']]);

      // The cost changes on the Gear list; writing again updates in place and removes the item that lost its cost.
      await stack.admin.from('production_records').update({ data: { id: 'g-1', item: 'Camera kit', category: 'camera', owner: 'Rental house', status: 'needed', cost: 450 } }).eq('project_id', projectId).eq('item_id', 'g-1');
      await stack.admin.from('production_records').update({ data: { id: 'g-2', item: 'Light kit', category: 'camera', owner: 'Rental house', status: 'needed', cost: null } }).eq('project_id', projectId).eq('item_id', 'g-2');
      await page.reload();
      await section.waitFor({ timeout: 30_000 });
      await expect(section).toContainText('$450');
      await section.getByRole('button', { name: 'Write to the budget' }).click();
      await expect.poll(lines).toEqual([['Equipment · Camera kit', 450, 'Equipment']]);

      await page.screenshot({ path: 'test-results/gear-costs.png', fullPage: true });
    } finally { await ctx.close(); await browser.close(); }
  });
});
