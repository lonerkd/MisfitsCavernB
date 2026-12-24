import { chromium } from '@playwright/test';
import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';

// The budget by account (Studio › Production › Money): lines the chart of accounts knows are filed under their stable account number,
// one it does not know is listed under "No account" with a visible warning and no number (BACKLOG 3.79 (d)). Nothing is stored for
// this, so the spec seeds ordinary budget lines. Opt-in: E2E_LOCAL_STACK=1 (see e2e/support/stack.ts).
test.describe('Budget by account in Studio › Money (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let me: QaUser;
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    me = await stack.createUser({ label: 'budgetacct' });
    projectId = (await stack.createProject(me, { title: `Accounts ${stack.tag}`, status: 'pre-production' })).id;
    const seeded = await stack.admin.from('budget_items').insert([
      { project_id: projectId, category: 'Director fee', description: 'Direction', amount: 5000, above_the_line: true, created_by: me.id },
      { project_id: projectId, category: 'Lead cast', description: 'Cast', amount: 3000, above_the_line: true, created_by: me.id },
      { project_id: projectId, category: 'Camera package', description: 'Equipment', amount: 2000, above_the_line: false, created_by: me.id },
      { project_id: projectId, category: 'Mystery line', amount: 700, above_the_line: false, created_by: me.id },
    ]);
    expect(seeded.error).toBeNull();
  });

  test('known lines sit under their account, an unknown one is blank with a warning', async ({ stack }) => {
    test.setTimeout(120_000);
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
    const page = await ctx.newPage();
    try {
      await stack.signIn(page, me);
      await page.goto(`/studio?project=${projectId}&tab=production&view=money`);
      await page.getByTestId('accounts-section').getByText(/^Budget by account/).click();
      const table = page.getByTestId('accounts-table');
      await table.waitFor({ timeout: 30_000 });

      await expect(table.getByRole('rowgroup', { name: '1300 Direction' })).toContainText('Director fee');
      await expect(table.getByRole('rowgroup', { name: '1400 Cast' })).toContainText('Lead cast');
      await expect(table.getByRole('rowgroup', { name: '2300 Equipment' })).toContainText('Camera package');
      await expect(table.getByRole('rowgroup', { name: 'No account' })).toContainText('Mystery line');
      await expect(table.getByRole('row', { name: /No account subtotal \$700/ })).toBeVisible();

      const warn = page.getByTestId('accounts-warning');
      await expect(warn).toContainText('Mystery line');
      await expect(warn).toContainText('no account number');

      await page.getByText('The chart of accounts', { exact: true }).click();
      await expect(page.getByTestId('accounts-legend')).toContainText('1300 · Direction');

      await page.screenshot({ path: 'test-results/budget-accounts.png', fullPage: true });
    } finally { await ctx.close(); await browser.close(); }
  });

  test('the owner files a line under another account, it persists, and reset restores the default', async ({ stack }) => {
    test.setTimeout(120_000);
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
    const page = await ctx.newPage();
    const stored = async () => ((await stack.admin.from('projects').select('settings').eq('id', projectId).single()).data?.settings as { accountOverrides?: Record<string, number> } | null)?.accountOverrides ?? {};
    const mystery = (await stack.admin.from('budget_items').select('id').eq('project_id', projectId).eq('category', 'Mystery line').single()).data!.id;
    try {
      await stack.signIn(page, me);
      await page.goto(`/studio?project=${projectId}&tab=production&view=money`);
      await page.getByTestId('accounts-section').getByText(/^Budget by account/).click();
      const table = page.getByTestId('accounts-table');
      await table.waitFor({ timeout: 30_000 });
      await expect(table.getByRole('rowgroup', { name: 'No account' })).toContainText('Mystery line');

      // Override wins: the unknown line moves under Crew, its warning goes, the stored shape is one entry.
      await table.getByLabel('Account for Mystery line').selectOption({ label: '2100 · Crew' });
      await expect(table.getByRole('rowgroup', { name: '2100 Crew' })).toContainText('Mystery line', { timeout: 15_000 });
      await expect(table.getByRole('rowgroup', { name: 'No account' })).toHaveCount(0);
      await expect(page.getByTestId('accounts-warning')).toHaveCount(0);
      expect(await stored()).toEqual({ [mystery]: 2100 });
      // The lines that had a default are untouched.
      await expect(table.getByRole('rowgroup', { name: '1300 Direction' })).toContainText('Director fee');

      await page.reload();
      await page.getByTestId('accounts-section').getByText(/^Budget by account/).click();
      await expect(page.getByTestId('accounts-table').getByRole('rowgroup', { name: '2100 Crew' })).toContainText('Mystery line', { timeout: 30_000 });

      // Reset: back to the default, warned again, nothing stored.
      await page.getByTestId('accounts-table').getByLabel('Account for Mystery line').selectOption({ label: 'Back to the default' });
      await expect(page.getByTestId('accounts-table').getByRole('rowgroup', { name: 'No account' })).toContainText('Mystery line', { timeout: 15_000 });
      await expect(page.getByTestId('accounts-warning')).toContainText('Mystery line');
      expect(await stored()).toEqual({});
      await page.screenshot({ path: 'test-results/budget-accounts-override.png', fullPage: true });
    } finally { await ctx.close(); await browser.close(); }
  });
});
