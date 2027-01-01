import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// A link that says "cast them" lands on the Casting Board, not on the 77-row list above it (Peter, 2026-12-28).
// Opt-in: E2E_LOCAL_STACK=1.
test.describe('Casting links (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('#casting-board scrolls a long cast to the board, and the list above is a capped window', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const lines = ['INT. DOCK OFFICE - NIGHT', ''];
    for (let i = 1; i <= 40; i++) lines.push('', `PERSON${String(i).padStart(2, '0')}`, 'Line.', '');
    const sam = await stack.createUser({ label: 'castlink' });
    const project = await stack.createProject(sam, { title: `Cast link ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Big', content: lines.join('\n'), project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/studio?project=${project.id}&tab=production&view=cast#casting-board`);
    const board = page.locator('#casting-board');
    await expect(board).toBeVisible({ timeout: 60_000 });
    await expect.poll(async () => (await board.boundingBox())?.y ?? 9999, { timeout: 30_000 }).toBeLessThan(600); // on screen (the page ends before the board can reach the very top)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
    await expect(page.getByLabel('More characters')).toBeVisible();
  });
});
