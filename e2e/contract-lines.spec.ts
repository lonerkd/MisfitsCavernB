import { chromium } from '@playwright/test';
import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';

// A contract's lines (Studio › Production › Paperwork) and what they commit in Money › Budget by account (BACKLOG 3.79 part 2).
// The owner adds a line to a contract, names the budget line it draws on, and the account table shows it "under contract" on that
// budget line's account; a line with neither is named as having no account. Opt-in: E2E_LOCAL_STACK=1 (see e2e/support/stack.ts).
test.describe('Contract lines in Paperwork and Budget by account (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let me: QaUser;
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    me = await stack.createUser({ label: 'contractlines' });
    projectId = (await stack.createProject(me, { title: `Contracts ${stack.tag}`, status: 'pre-production' })).id;
    const budget = await stack.admin.from('budget_items').insert({ project_id: projectId, category: 'Lead cast', description: 'Cast', amount: 3000, above_the_line: true, created_by: me.id });
    expect(budget.error).toBeNull();
    const doc = await stack.admin.from('project_documents').insert({ project_id: projectId, kind: 'contract', title: 'Lead actor deal', status: 'needed', created_by: me.id });
    expect(doc.error).toBeNull();
  });

  for (const [name, viewport] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]] as const) {
    test(`add lines on the contract, see them under contract in the budget (${name})`, async ({ stack }) => {
      test.setTimeout(150_000);
      const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
      const ctx = await browser.newContext({ viewport });
      const page = await ctx.newPage();
      await stack.admin.from('contract_lines').delete().eq('project_id', projectId);
      try {
        await stack.signIn(page, me);
        await page.goto(`/studio?project=${projectId}&tab=production&view=paperwork`);
        await page.getByRole('button', { name: 'Edit Lead actor deal' }).click();

        const lines = page.getByRole('region', { name: 'What Lead actor deal pays for' });
        await lines.getByLabel('What the new line pays for').fill('Day rate');
        await lines.getByLabel('Amount of the new line').fill('1200');
        await lines.getByLabel('Budget line of the new line').selectOption({ label: 'Lead cast: Cast' });
        await lines.getByRole('button', { name: 'Add line' }).click();
        await expect(lines.getByLabel('Description of Day rate')).toBeVisible();

        await lines.getByLabel('What the new line pays for').fill('Overtime');
        await lines.getByLabel('Amount of the new line').fill('300');
        await lines.getByRole('button', { name: 'Add line' }).click();
        await expect(lines.getByLabel('Description of Overtime')).toBeVisible();
        await expect(lines).toContainText('$1,500 in all');
        await page.screenshot({ path: `test-results/contract-lines-paperwork-${name}.png`, fullPage: true });

        const stored = await stack.admin.from('contract_lines').select('description, amount, budget_item_id, account_number').eq('project_id', projectId).order('position');
        expect(stored.data?.map((l) => [l.description, Number(l.amount), l.budget_item_id !== null, l.account_number])).toEqual([['Day rate', 1200, true, null], ['Overtime', 300, false, null]]);

        await page.goto(`/studio?project=${projectId}&tab=production&view=money`);
        await page.getByTestId('accounts-section').getByText(/^Budget by account/).click();
        const under = page.getByTestId('accounts-contracts');
        await under.waitFor({ timeout: 30_000 });
        await expect(under.getByRole('row', { name: /1400 · Cast \$1,200/ })).toBeVisible();
        await expect(under.getByRole('row', { name: /No account.*\$300/ })).toBeVisible();
        await page.screenshot({ path: `test-results/contract-lines-accounts-${name}.png`, fullPage: true });
      } finally { await ctx.close(); await browser.close(); }
    });
  }
});
