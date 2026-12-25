import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 4.13: a part of the editor first opened with no signal (its code was never fetched) says so, the script
// stays up, and it loads when the signal is back. Opt-in: E2E_LOCAL_STACK=1 (production build: real chunks).
test.describe('Editor parts first opened offline (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the Script panel and Compare say they could not load, and load on reconnect', async ({ page, context, stack }) => {
    test.setTimeout(180_000);
    const sam = await stack.createUser({ label: 'offedit' });
    const project = await stack.createProject(sam, { title: `Editor parts ${stack.tag}`, status: 'pre-production' });
    const script = await stack.insert('scripts', { title: 'Pier', content: 'INT. DOCK OFFICE - NIGHT\n\nMaya counts the tickets.\n', project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.goto(`/editor?view=write&script=${(script as { id: string }).id}`);
    const tab = page.getByRole('tab', { name: 'Script', exact: true });
    await expect(tab).toBeVisible({ timeout: 40_000 });
    await page.waitForLoadState('networkidle');

    const crashed = page.getByText(/something went wrong|loading chunk|editor error/i);
    const notes = page.getByRole('status').filter({ hasText: 'could not load' });
    await context.setOffline(true);
    await tab.click();
    await expect(notes.first()).toBeVisible({ timeout: 15_000 });
    await expect(crashed).toHaveCount(0);
    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    const blocked = page.getByRole('dialog', { name: 'Could not load' });
    await expect(blocked).toBeVisible({ timeout: 15_000 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/offline-editor.png` });
    await blocked.getByRole('button', { name: 'Close' }).click();
    await expect(blocked).toHaveCount(0);

    await context.setOffline(false);
    await expect(notes).toHaveCount(0, { timeout: 30_000 });
    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Compare script versions' })).toBeVisible({ timeout: 30_000 });
    await expect(crashed).toHaveCount(0);
  });
});
