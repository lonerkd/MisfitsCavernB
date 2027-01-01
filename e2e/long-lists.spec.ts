import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// A long script keeps its lists short: Characters scrolls its cards in a window, and Continuity shows one line per scene
// until a scene is opened (Peter, 2026-12-28: 77 characters, long scene lists). Opt-in: E2E_LOCAL_STACK=1.
test.describe('Long lists (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Characters windows its cards and Continuity folds its scenes', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const lines: string[] = [];
    for (let sc = 0; sc < 20; sc++) {
      lines.push(`INT. ROOM ${sc} - DAY`, '', 'Action.', '');
      for (const k of [sc, (sc * 3 + 1) % 30, 0]) lines.push(`PERSON${String(k + 1).padStart(2, '0')}`, 'A line.', '');
    }
    const sam = await stack.createUser({ label: 'longlists' });
    const project = await stack.createProject(sam, { title: `Long ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Big', content: lines.join('\n'), project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 900 });

    await page.goto(`/studio?project=${project.id}&tab=story&section=characters`);
    await expect(page.getByLabel('More characters')).toBeVisible({ timeout: 60_000 });

    await page.goto(`/studio?project=${project.id}&tab=production&view=continuity`);
    const first = page.getByRole('button', { name: /^Open scene 1$/ });
    await expect(first).toBeVisible({ timeout: 60_000 });
    await first.click();
    await expect(page.getByPlaceholder('Look, wardrobe, make-up').first()).toBeVisible();
    await page.getByRole('button', { name: 'Close all' }).click();
    await expect(page.getByPlaceholder('Look, wardrobe, make-up')).toHaveCount(0);
  });
});
