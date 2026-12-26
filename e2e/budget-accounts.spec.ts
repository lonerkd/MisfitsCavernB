import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { entriesOf, bytesOf } from '../lib/scriptos/zip';
import { openPrintSuite } from './support/print';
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

  // The screen, the print/CSV and the Excel file all read one resolver: an override moves the line in every one of them, and a line on
  // no account is blank with a warning, never numbered by position.
  test('the Excel file and the CSV follow the override and warn about a line on no account', async ({ stack }) => {
    test.setTimeout(150_000);
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });
    const page = await ctx.newPage();
    // One open of the Print suite gives both files; the dialog is closed afterwards so the next round can reach the page.
    const exportBoth = async (): Promise<{ rows: string[][]; csv: string }> => {
      await openPrintSuite(page, 'the budget');
      const [xl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Excel: the budget' }).click()]);
      const zip = new Uint8Array(readFileSync((await xl.path())!));
      const entry = entriesOf(zip, 'xlsx').find((e) => e.name === 'xl/worksheets/sheet1.xml')!;
      const xml = new TextDecoder().decode(await bytesOf(zip, entry));
      const rows = await page.evaluate((x) => [...new DOMParser().parseFromString(x, 'application/xml').getElementsByTagName('row')].map((r) => [...r.getElementsByTagName('c')].map((c) => c.textContent ?? '')), xml);
      const [cv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV: the budget' }).click()]);
      const csv = readFileSync((await cv.path())!, 'utf8');
      await page.getByRole('dialog').getByRole('button', { name: /close/i }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      return { rows, csv };
    };
    try {
      await stack.signIn(page, me);
      await page.goto(`/studio?project=${projectId}&tab=production&view=money`);
      await page.getByLabel('Category').waitFor({ timeout: 30_000 });

      // No override: Mystery line is on no account, blank, and the sheet and the CSV both say so.
      let { rows, csv } = await exportBoth();
      expect(rows.find((r) => r.includes('Mystery line'))?.[0]).toBe('');
      expect(rows.find((r) => r.includes('Director fee'))?.[0]).toBe('1300');
      expect(rows.some((r) => /1 line has no account: Mystery line/.test(r[0] ?? ''))).toBe(true);
      expect(csv).toMatch(/Account,Line/);
      expect(csv).toMatch(/1300,Director fee/);
      expect(csv).toMatch(/^,Mystery line/m); // blank Account: the CSV holds tables only, so the warning lives in the Excel file and the print

      // Override: the owner files it under Crew; the file and the CSV follow, and the warning is gone.
      await page.getByTestId('accounts-section').getByText(/^Budget by account/).click();
      await page.getByTestId('accounts-table').getByLabel('Account for Mystery line').selectOption({ label: '2100 · Crew' });
      await expect(page.getByTestId('accounts-table').getByRole('rowgroup', { name: '2100 Crew' })).toContainText('Mystery line', { timeout: 15_000 });
      ({ rows, csv } = await exportBoth());
      expect(rows.find((r) => r.includes('Mystery line'))?.[0]).toBe('2100');
      expect(rows.some((r) => /no account/.test(r[0] ?? '') && /Mystery/.test(r[0] ?? ''))).toBe(false);
      expect(csv).toMatch(/2100,Mystery line/);

      // Reset: back to blank with the warning (and leave the project as the other tests expect it).
      await page.getByTestId('accounts-table').getByLabel('Account for Mystery line').selectOption({ label: 'Back to the default' });
      await expect(page.getByTestId('accounts-warning')).toContainText('Mystery line', { timeout: 15_000 });
      ({ rows } = await exportBoth());
      expect(rows.find((r) => r.includes('Mystery line'))?.[0]).toBe('');
    } finally { await ctx.close(); await browser.close(); }
  });
});
