import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.7: Tab and stash triggers with several carets. Three carets on three action lines: Tab moves every line to the
// next element (here CHARACTER, so each line is capitalised) and the carets stay. Two carets after a `;cold` trigger: Tab
// expands the snippet at both; and picking the trigger from the suggestion list expands it at both too.
// Opt-in: E2E_LOCAL_STACK=1.

const ACTION = 'INT. KITCHEN - DAY\n\nMaya waits.\nBen nods.\nLeo grins.';

test.describe('Tab and triggers with several carets (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Tab moves every caret\'s line to the next element', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'multi-tab' });
    const project = await stack.createProject(owner, { title: `MultiTab ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: 'Tab', content: ACTION, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(ACTION, { timeout: 30_000 });

    await editor.focus();
    await editor.evaluate((el: HTMLTextAreaElement) => { const at = el.value.indexOf('Maya waits.') + 'Maya'.length; el.setSelectionRange(at, at); });
    await page.keyboard.press('Control+Alt+ArrowDown');
    await page.keyboard.press('Control+Alt+ArrowDown');
    await expect(page.getByTestId('multi-carets')).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(editor).toHaveValue('INT. KITCHEN - DAY\n\nMAYA WAITS.\nBEN NODS.\nLEO GRINS.');
    // Still three carets: the next key types at each line's end.
    await expect(page.getByTestId('multi-carets')).toBeVisible();
    await page.keyboard.type('!');
    await expect(editor).toHaveValue('INT. KITCHEN - DAY\n\nMAYA WAITS.!\nBEN NODS.!\nLEO GRINS.!');
  });

  test('a trigger expands at every caret on Tab', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'multi-trigger' });
    const project = await stack.createProject(owner, { title: `MultiTrig ${stack.tag}` });
    const start = 'INT. KITCHEN - DAY\n\n';
    const first = `${start}a ;cold\nb ;cold`;
    const script = (await stack.insert('scripts', { title: 'Trig', content: first, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.insert('script_stash', { script_id: script, text: 'EXT. HARBOUR - NIGHT', trigger: 'cold', created_by: owner.id });

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(first, { timeout: 30_000 });

    // Tab with a caret after each `;cold`.
    await editor.focus();
    await editor.evaluate((el: HTMLTextAreaElement) => { const at = el.value.indexOf('a ;cold') + 'a ;cold'.length; el.setSelectionRange(at, at); });
    await page.keyboard.press('Control+Alt+ArrowDown');
    await page.keyboard.press('Tab');
    await expect(editor).toHaveValue(`${start}a EXT. HARBOUR - NIGHT\nb EXT. HARBOUR - NIGHT`);
  });

  test('picking a trigger from the suggestion list expands it at every caret', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'multi-trigger2' });
    const project = await stack.createProject(owner, { title: `MultiTrig2 ${stack.tag}` });
    const start = 'INT. KITCHEN - DAY\n\n';
    const typed = `${start}a ;col\nb ;col`;
    const script = (await stack.insert('scripts', { title: 'Trig2', content: typed, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.insert('script_stash', { script_id: script, text: 'EXT. HARBOUR - NIGHT', trigger: 'cold', created_by: owner.id });

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(typed, { timeout: 30_000 });

    await editor.focus();
    await editor.evaluate((el: HTMLTextAreaElement) => { const at = el.value.indexOf('a ;col') + 'a ;col'.length; el.setSelectionRange(at, at); });
    await page.keyboard.press('Control+Alt+ArrowDown');
    await page.keyboard.type('d');
    await expect(editor).toHaveValue(`${start}a ;cold\nb ;cold`);
    await expect(page.getByRole('option', { name: ';cold' })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(editor).toHaveValue(`${start}a EXT. HARBOUR - NIGHT\nb EXT. HARBOUR - NIGHT`);
  });
});
