import { test, expect, stackEnabled, stackSkipReason } from './support/stack';
import { chooseProject } from './support/project';
import { openPrintSuite } from './support/print';

// Money reads that fail say so with Retry, never an empty list; and Escape still closes the Print suite after printing
// (opt-in: E2E_LOCAL_STACK=1).
test.describe('Studio money: failed reads and the print dialog (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('templates, tax profiles and vendors: an error and Retry; Escape closes Print suite after printing', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'silent' });
    const project = await stack.createProject(owner, { status: 'pre-production' });
    await stack.signIn(page, owner);

    const tables = ['budget_templates', 'tax_profiles', 'vendors'];
    for (const t of tables) await page.route(`**/rest/v1/${t}*`, (route) => route.abort());
    await page.goto('/studio?tab=production&view=money');
    await chooseProject(page, project.id);

    const bar = (text: string) => page.getByRole('alert').filter({ hasText: text });
    const bars = ['Could not read the starting templates', 'Could not read the tax profiles', 'Could not read the vendors'].map(bar);
    for (const b of bars) await expect(b).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('No tax profiles are loaded.')).toHaveCount(0);

    for (const t of tables) await page.unroute(`**/rest/v1/${t}*`);
    for (const b of bars) {
      await b.getByRole('button', { name: 'Retry' }).click();
      await expect(b).toHaveCount(0, { timeout: 30_000 });
    }
    await expect(page.getByRole('group', { name: 'Start from a template' })).toBeVisible();

    await openPrintSuite(page, 'the budget');
    const dialog = page.getByRole('dialog', { name: 'Print suite' });
    await dialog.getByRole('button', { name: 'Print / PDF: the budget' }).click();
    // The print frame took the keyboard to print; it must hand it back even while the frame is still there (no afterprint here).
    await expect(page.locator('iframe[aria-hidden="true"]')).toHaveCount(1);
    await page.waitForTimeout(3_000); // the frame loads and prints after the click; give it time to take the keyboard
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).not.toBe('IFRAME');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });
});
