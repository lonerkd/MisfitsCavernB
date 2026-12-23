import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Words typed while a script is still opening (slow server, stored copy on this device) stay. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Typing while a script opens (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Sam types before the shared document has loaded and keeps the words', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'opentype' });
    const project = await stack.createProject(owner, { title: `Open ${stack.tag}`, status: 'pre-production' });
    const start = 'INT. KITCHEN - DAY\n\nMaya waits.\n\n';
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: start, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    const column = async (name: 'content' | 'yjs_state') => ((await stack.admin.from('scripts').select(name).eq('id', script).single()).data as Record<string, string | null>)[name];

    await signInAs(page, owner);
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(start, { timeout: 30_000 });
    // The first open leaves a stored copy on this device and on the server.
    await expect.poll(() => column('yjs_state'), { timeout: 30_000 }).toBeTruthy();

    // The second open is held where it reads the shared document.
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    let asked = false;
    await page.route(/\/rest\/v1\/scripts\?select=content(%2C|,)yjs_state/, async (route) => { asked = true; await held; await route.continue(); });
    await page.reload();
    await expect(editor).toHaveValue(start, { timeout: 30_000 });
    await expect.poll(() => asked, { timeout: 30_000 }).toBe(true);
    await editor.focus();
    await page.keyboard.press('Control+End');
    await page.keyboard.type('She leaves.');
    release();

    await expect.poll(() => column('content'), { timeout: 30_000 }).toBe(`${start}She leaves.`);
    await expect(editor).toHaveValue(`${start}She leaves.`);
  });
});
