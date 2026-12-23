import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.7: several carets. Sam selects a name with Ctrl+D, takes every copy of it with more Ctrl+D, and types a new
// name over all of them at once; then adds a caret on the next line with Ctrl+Alt+↓ and types on both; then Escape
// goes back to one caret. The text is saved. Opt-in: E2E_LOCAL_STACK=1. Screenshots go where SHOTS points.

const BASE = [
  'INT. KITCHEN - NIGHT', '', 'Maya pours coffee. Maya waits.', '', 'MAYA', 'Good morning.', '',
].join('\n');

test.describe('Multi-caret editing (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Ctrl+D renames every copy, Ctrl+Alt+Down adds a caret, Escape leaves one', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'multicursor' });
    const project = await stack.createProject(owner, { title: `Carets ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: 'Carets', content: BASE, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(BASE, { timeout: 30_000 });

    // The caret inside the first "Maya": Ctrl+D picks the word, then each next copy (case-sensitive: MAYA stays).
    const first = BASE.indexOf('Maya');
    await editor.focus();
    await editor.evaluate((el: HTMLTextAreaElement, at) => el.setSelectionRange(at + 1, at + 1), first);
    await page.keyboard.press('Control+d');
    await page.keyboard.press('Control+d');
    await expect(page.getByTestId('multi-carets')).toBeVisible();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/multicursor-select.png` });
    await page.keyboard.type('Ben');
    const RENAMED = BASE.replace('Maya pours coffee. Maya waits.', 'Ben pours coffee. Ben waits.');
    await expect(editor).toHaveValue(RENAMED);

    // Escape: one caret again; the next key is the box's own.
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('multi-carets')).toBeHidden();

    // A caret at the start of "MAYA", one more on "Good morning." below it: both get the same words.
    const cue = RENAMED.indexOf('MAYA');
    await editor.evaluate((el: HTMLTextAreaElement, at) => el.setSelectionRange(at, at), cue);
    await page.keyboard.press('Control+Alt+ArrowDown');
    await expect(page.getByTestId('multi-carets')).toBeVisible();
    await page.keyboard.type('> ');
    const BOTH = RENAMED.replace('MAYA\nGood morning.', '> MAYA\n> Good morning.');
    await expect(editor).toHaveValue(BOTH);
    await page.keyboard.press('Escape');

    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', script).single()).data?.content, { timeout: 30_000 }).toBe(BOTH);
  });
});
