import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// A frame drawn inside another is nested in it (3.80 D): moving the outer frame carries the inner frame and the cards of both.
// Nesting is the frames' geometry, so nothing extra is stored. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Nested frames (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the arrow keys on the outer frame move the inner frame and both frames\' cards', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const sam = await stack.createUser({ label: 'nest' });
    const project = await stack.createProject(sam, { title: `Nest ${stack.tag}`, status: 'pre-production' });
    const board = (await stack.insert('mood_boards', { project_id: project.id, name: 'Nest', template: 'free', created_by: sam.id })) as { id: string };
    const frame = async (label: string, x: number, y: number, w: number, h: number) =>
      (await stack.insert('mood_board_groups', { project_id: project.id, board_id: board.id, label, x, y, w, h, created_by: sam.id })) as { id: string };
    const outer = await frame('Act one', 5, 5, 60, 60);
    const inner = await frame('Opening', 10, 15, 25, 25);
    const card = async (note: string, x: number, y: number, group: string) =>
      (await stack.insert('mood_board_items', { project_id: project.id, board_id: board.id, note, x, y, w: 10, z: 1, group_id: group, created_by: sam.id })) as { id: string };
    const a = await card('In the outer frame', 40, 45, outer.id);
    const b = await card('In the inner frame', 15, 20, inner.id);
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1300, height: 1000 });
    await page.goto('/studio?tab=library&section=boards');
    await chooseProject(page, project.id);
    await page.goto(`/studio?tab=library&section=boards&board=${board.id}`);
    const label = page.getByRole('button', { name: /^Frame: Act one/ });
    await expect(label).toBeVisible({ timeout: 40_000 });
    await label.focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    const xs = async () => ({
      outer: (await stack.admin.from('mood_board_groups').select('x').eq('id', outer.id).single()).data!.x,
      inner: (await stack.admin.from('mood_board_groups').select('x').eq('id', inner.id).single()).data!.x,
      a: (await stack.admin.from('mood_board_items').select('x').eq('id', a.id).single()).data!.x,
      b: (await stack.admin.from('mood_board_items').select('x').eq('id', b.id).single()).data!.x,
    });
    // Five key presses, five saves: wait until the last one has landed on every row.
    await expect.poll(async () => { const v = await xs(); return [v.outer, v.inner, v.a, v.b].map((n, i) => Math.round(n - [5, 10, 40, 15][i])).join(','); }, { timeout: 30_000 }).toBe('5,5,5,5');
    const after = await xs();
    expect(after.outer - 5).toBeCloseTo(after.inner - 10, 1);
    expect(after.a - 40).toBeCloseTo(after.outer - 5, 1);
    expect(after.b - 15).toBeCloseTo(after.outer - 5, 1);
  });
});
