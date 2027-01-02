import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// The canvas zooms and pans (3.80 D): at 200% the board is twice as wide inside a scrolling window, a card dragged there
// saves the same percent position it would at 100%, and the level is remembered on the device. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Board zoom (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('zoom in, pan, drag a card, fit the board', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const sam = await stack.createUser({ label: 'zoom' });
    const project = await stack.createProject(sam, { title: `Zoom ${stack.tag}`, status: 'pre-production' });
    const board = (await stack.insert('mood_boards', { project_id: project.id, name: 'Zoom', template: 'free', created_by: sam.id })) as { id: string };
    const card = (await stack.insert('mood_board_items', { project_id: project.id, board_id: board.id, note: 'Far corner', x: 70, y: 60, w: 20, z: 1, created_by: sam.id })) as { id: string };
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto('/studio?tab=library&section=boards');
    await chooseProject(page, project.id);
    await page.goto(`/studio?tab=library&section=boards&board=${board.id}`);
    const canvas = page.getByRole('listbox', { name: /^Board:/ });
    await expect(canvas).toBeVisible({ timeout: 40_000 });
    const w1 = (await canvas.boundingBox())!.width;

    await page.getByRole('button', { name: 'Zoom in' }).click();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(page.getByRole('group', { name: 'Zoom the board' })).toContainText('200%');
    const w2 = (await canvas.boundingBox())!.width;
    expect(Math.round(w2 / w1)).toBe(2);

    // Panning is scrolling the window; the far card comes into reach and drags by the same percentage of the board.
    const note = page.getByRole('option', { name: /Far corner/ });
    await note.scrollIntoViewIfNeeded();
    const b = (await note.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 - 100, b.y + b.height / 2 - 60, { steps: 6 });
    await page.mouse.up();
    await expect.poll(async () => (await stack.admin.from('mood_board_items').select('x').eq('id', card.id).single()).data?.x).toBeLessThan(70);
    const saved = (await stack.admin.from('mood_board_items').select('x, y').eq('id', card.id).single()).data!;
    expect(saved.x).toBeGreaterThan(55); // 100 px of a 2400 px-wide board is about 4 percent, not 8

    // The level is kept on this device; Fit puts the whole board back.
    await page.reload();
    await expect(page.getByRole('group', { name: 'Zoom the board' })).toContainText('200%', { timeout: 40_000 });
    await page.getByRole('button', { name: 'Fit the board' }).click();
    await expect(page.getByRole('group', { name: 'Zoom the board' })).toContainText('100%');
  });
});
