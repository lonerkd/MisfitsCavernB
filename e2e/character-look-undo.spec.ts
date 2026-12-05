import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.60: taking a look off a character (the little x on its thumbnail) is taken back with Ctrl Z; the library item was never
// touched. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. FERRY - NIGHT', '', 'MAYA stands at the rail.', '', 'MAYA', 'Do you remember the harbour?', ''].join('\n');

test.describe('Undo of taking a look off a character (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('unlink, then Ctrl Z: the character has the look again', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const sam = await stack.createUser({ label: 'lookundo' });
    const project = await stack.createProject(sam, { title: `Look undo ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Ferry', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto('/studio?tab=story&view=story');
    const picker = page.getByLabel('Active project');
    await picker.waitFor();
    if ((await picker.inputValue()) !== project.id) await picker.selectOption(project.id);
    await expect(page.getByTestId('character-insights')).toBeVisible({ timeout: 30_000 });

    // The card's row (script_characters) is made when the card first needs it; make it, and a library link, then look again.
    const admin = stack.admin;
    const scriptId = (await admin.from('scripts').select('id').eq('project_id', project.id).limit(1)).data![0].id;
    const charId = (await admin.from('script_characters').insert({ script_id: scriptId, name: 'MAYA' }).select('id').single()).data!.id;
    const media = (await admin.from('media').insert({ project_id: project.id, kind: 'link', title: 'Harbour look', external_url: 'https://example.com/harbour', created_by: sam.id }).select('id').single()).data!.id;
    expect((await admin.from('character_media').insert({ project_id: project.id, character_id: charId, media_id: media, created_by: sam.id })).error).toBeNull();
    await page.reload();
    await expect(page.getByTestId('character-insights')).toBeVisible({ timeout: 30_000 });

    await page.getByRole('button', { name: /^Unlink Harbour look/ }).click();
    await expect.poll(async () => (await admin.from('character_media').select('media_id').eq('character_id', charId)).data!.length, { timeout: 15_000 }).toBe(0);
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    await expect(page.getByText(/^Undone: Took a look off/)).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => (await admin.from('character_media').select('media_id').eq('character_id', charId)).data!.length, { timeout: 15_000 }).toBe(1);
    await expect(page.getByRole('button', { name: /^Unlink Harbour look/ })).toBeVisible();
    expect((await admin.from('media').select('id').eq('id', media)).data).toHaveLength(1);
  });
});
