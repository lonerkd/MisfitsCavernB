import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.12: review mode offers a scene the other version moved as ONE change (taken or left whole), and on a phone the
// Compare and review sheets are drawn above the editor's floating scene bar. Opt-in: E2E_LOCAL_STACK=1. Screenshots go where
// SHOTS points (unset: none).
const lines = (...scenes: string[][]) => scenes.map((s) => s.join('\n')).join('\n\n') + '\n';
const KITCHEN = ['INT. KITCHEN - NIGHT', '', 'Maya pours coffee.'];
const PIER = ['EXT. PIER - DAY', '', 'Boats rock against the posts.'];
const HALL = ['INT. HALL - DAY', '', 'Ben waits by the door.'];

test.describe('Review of a moved scene (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a moved scene is one card, taking it puts the scene back, and the phone sheets are not covered', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const owner = await stack.createUser({ label: 'reviewmoved' });
    const project = await stack.createProject(owner, { title: `Review moved ${stack.tag}`, status: 'pre-production' });
    const draft = lines(KITCHEN, HALL, PIER);
    const revision = lines(KITCHEN, PIER, HALL);
    const script = (await stack.insert('scripts', { title: 'Kitchen', content: draft, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.admin.from('script_revisions').insert({ script_id: script, color_index: 1, label: 'Blue Revision', snapshot: revision, created_by: owner.id });

    await signInAs(page, owner);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(draft, { timeout: 30_000 });
    await page.getByRole('button', { name: /^Tools:/ }).click();
    await page.getByRole('tab', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare script versions' });
    await expect(dialog).toBeVisible();

    // The point at the middle of a control belongs to the sheet: nothing from the page paints over it.
    const clear = (loc: ReturnType<typeof page.locator>) => loc.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    expect(await clear(dialog.getByRole('button', { name: 'Review into draft…' }))).toBe(true);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/compare-sheet-390.png` });
    await dialog.getByRole('button', { name: 'Review into draft…' }).click();

    const review = page.getByRole('dialog', { name: 'Review “Blue Revision” into the draft' });
    await expect(review).toBeVisible();
    await expect(review.getByRole('switch', { name: /Take change/ })).toHaveCount(1);
    await expect(review.getByText(/Moved: /)).toBeVisible();
    await review.getByRole('switch', { name: /Take change 1/ }).click();
    expect(await clear(review.getByRole('button', { name: 'Take 1 change' }))).toBe(true);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/review-moved-390.png` });
    await review.getByRole('button', { name: 'Take 1 change' }).click();
    await expect(review).toBeHidden();
    await expect(page.getByText(/Took 1 change from “Blue Revision”/)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(editor).toHaveValue(revision);
  });
});
