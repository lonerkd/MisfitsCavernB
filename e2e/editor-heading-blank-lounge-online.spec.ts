import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// 3.83 small ones. (1) Typing INT. straight under dialogue puts a blank line before the heading, and the caret stays after the
// typed text. (2) The Lounge counts you as online the moment it opens (it said "0 of 2 online" until presence synced).
// Opt-in: E2E_LOCAL_STACK=1.
test.describe('Editor heading gap and Lounge online count (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a heading typed under dialogue gets its blank line', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'gap' });
    const project = await stack.createProject(owner, { title: `Gap ${stack.tag}`, status: 'pre-production' });
    const start = 'INT. KITCHEN - DAY\n\nMAYA\nHello.';
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: start, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(start, { timeout: 30_000 });
    await editor.focus();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('EXT. HARBOUR');
    await expect(editor).toHaveValue(`${start}\n\nEXT. HARBOUR`);
    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', script).single()).data?.content, { timeout: 30_000 }).toBe(`${start}\n\nEXT. HARBOUR`);
  });

  test('the Lounge counts you as online straight away', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'online' });
    await stack.createProject(owner, { title: `Online ${stack.tag}`, status: 'pre-production' });
    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/lounge');
    // The first count the bar paints already includes you; sample it as soon as it exists, not after presence has synced.
    const first = await page.locator('.mc-lounge-online span').first().waitFor({ state: 'attached', timeout: 30_000 }).then(() => page.locator('.mc-lounge-online span').first().textContent());
    expect(first).toMatch(/^[1-9]\d* of \d+ online$/);
  });
});
