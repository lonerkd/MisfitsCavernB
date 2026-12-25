import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.7: the search opened with nothing typed knows the page it was opened on. In the editor it does not offer
// "Open ScriptOS" (it would do nothing) and leads with the scripts; typing still finds everything. Opt-in: E2E_LOCAL_STACK=1.

test.describe('Context-aware commands (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('on the editor the palette leaves out Open ScriptOS and leads with scripts; on Home it offers it', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'palette-context' });
    const project = await stack.createProject(owner, { title: `Context ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: `Ctx ${stack.tag}`, content: 'INT. ROOM - DAY\n\nMaya waits.', project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    const open = async () => {
      await page.locator('[data-taskbar] .mc-taskbar').hover({ timeout: 30_000 });
      await page.getByRole('button', { name: 'Search (Caps Lock, then tilde)' }).click({ timeout: 30_000 });
      return page.getByRole('dialog', { name: 'Search the suite' });
    };

    await page.goto(`/editor?view=write&script=${script}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(/Maya waits/, { timeout: 30_000 });
    let palette = await open();
    await expect(palette.getByRole('button', { name: /Open Studio/ })).toBeVisible({ timeout: 15_000 });
    await expect(palette.getByRole('button', { name: /Open ScriptOS/ })).toHaveCount(0);
    // Typing is not filtered by the page: the command is still found.
    await palette.getByRole('textbox', { name: 'Search the suite' }).fill('ScriptOS');
    await expect(palette.getByRole('button', { name: /Open ScriptOS/ })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.goto('/');
    palette = await open();
    await expect(palette.getByRole('button', { name: /Open ScriptOS/ })).toBeVisible({ timeout: 15_000 });
    await expect(palette.getByRole('button', { name: /Go home/ })).toHaveCount(0);
  });
});
