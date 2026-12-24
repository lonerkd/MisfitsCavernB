import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.7: Go to (Ctrl/⌘ G) takes a percentage of the script. "0%" is the first page, "100%" the last, and the line
// under the box names the page it lands on; more than 100% is refused. Opt-in: E2E_LOCAL_STACK=1.

const SCENES = Array.from({ length: 12 }, (_, i) => [
  `INT. ROOM ${i + 1} - DAY`, '', ...Array.from({ length: 6 }, (_, k) => `Action line ${i + 1}.${k + 1} fills the page a little more.`), '',
].join('\n')).join('\n');

test.describe('Go to a percentage (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('50% names a page, 100% is the last page, 120% is refused', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'goto-percent' });
    const project = await stack.createProject(owner, { title: `Percent ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: 'Percent', content: SCENES, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(SCENES, { timeout: 30_000 });
    await editor.focus();

    await page.keyboard.press('Control+g');
    const box = page.getByPlaceholder('12 · p12 · 50% · a name');
    await expect(box).toBeVisible();
    await box.fill('50%');
    await expect(page.getByText(/^50% · page \d+/)).toBeVisible();
    await box.fill('120%');
    await expect(page.getByText('No 120% · 0% - 100%')).toBeVisible();
    await box.fill('100%');
    await expect(page.getByText(/^100% · page \d+/)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(box).toBeHidden();
  });
});
