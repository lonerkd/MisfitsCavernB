import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.7: the suggestion list works with several carets. Three half-typed cues ("MA") each get a "Y"; the list
// offers MAYA (as it does for one caret), and Enter completes all three at once. Then a second round: the carets are
// still three, a key still types at each, and Escape on the list closes it before it drops the extra carets.
// Opt-in: E2E_LOCAL_STACK=1.

const HEAD = 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n\n';
const BASE = `${HEAD}MA\nMA\nMA`;

test.describe('Suggestions with several carets (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Enter on the list completes the name at every caret', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'multi-suggest' });
    const project = await stack.createProject(owner, { title: `Suggest ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: 'Suggest', content: BASE, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(BASE, { timeout: 30_000 });
    // The names the list offers come from reading the script, which lands a moment after its text does.
    await page.waitForTimeout(1500);

    // The caret at the end of the first "MA", then a caret on each line below it.
    const first = HEAD.length + 2;
    await editor.focus();
    await editor.evaluate((el: HTMLTextAreaElement, at) => el.setSelectionRange(at, at), first);
    await page.keyboard.press('Control+Alt+ArrowDown');
    await page.keyboard.press('Control+Alt+ArrowDown');
    await expect(page.getByTestId('multi-carets')).toBeVisible();

    await page.keyboard.type('Y');
    await expect(editor).toHaveValue(`${HEAD}MAY\nMAY\nMAY`);
    await expect(page.getByRole('option')).toHaveText(['MAYA']);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/multicursor-suggest.png` });

    await page.keyboard.press('Enter');
    await expect(editor).toHaveValue(`${HEAD}MAYA\nMAYA\nMAYA`);
    await expect(page.getByRole('option')).toHaveCount(0);

    // Still three carets: the next key types at each.
    await page.keyboard.type('!');
    await expect(editor).toHaveValue(`${HEAD}MAYA!\nMAYA!\nMAYA!`);
  });

  test('Escape closes the list first and keeps the carets; typing goes on at each', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'multi-suggest2' });
    const project = await stack.createProject(owner, { title: `Suggest2 ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: 'Suggest2', content: BASE, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(BASE, { timeout: 30_000 });
    // The names the list offers come from reading the script, which lands a moment after its text does.
    await page.waitForTimeout(1500);

    await editor.focus();
    await editor.evaluate((el: HTMLTextAreaElement, at) => el.setSelectionRange(at, at), HEAD.length + 2);
    await page.keyboard.press('Control+Alt+ArrowDown');
    await page.keyboard.press('Control+Alt+ArrowDown');
    await page.keyboard.type('Y');
    await expect(page.getByRole('option')).toHaveText(['MAYA']);

    // Escape: the list closes, the three carets stay.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('option')).toHaveCount(0);
    await expect(page.getByTestId('multi-carets')).toBeVisible();
    await page.keyboard.type('Z');
    await expect(editor).toHaveValue(`${HEAD}MAYZ\nMAYZ\nMAYZ`);
  });
});
