import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 3.21: a scene's years and story layer show on its card, and the Scenes tab filters and sorts by era.
// Opt-in: E2E_LOCAL_STACK=1.
test.describe('Scenes by era (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the era shows on the card; the filter narrows the list and the sort puts the earliest first', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'era' });
    const project = await stack.createProject(owner, { title: `Era ${stack.tag}`, status: 'production' });
    const text = 'INT. HOUSE - 1964\n\nA girl waits.\n\nINT. HOUSE - 1962\n\nA boy waits.\n\nINT. HOUSE - NOW\n\nA woman waits.\n';
    const script = (await stack.insert('scripts', { title: 'A', content: text, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    const rows = [
      ['INT. HOUSE - 1964', [1964], 'FLASHBACK'],
      ['INT. HOUSE - 1962', [1962], null],
      ['INT. HOUSE - NOW', null, null],
    ] as const;
    for (const [i, [heading, years, layer]] of rows.entries()) {
      await stack.insert('scenes', { project_id: project.id, script_id: script, ordinal: i, scene_number: i + 1, title: heading, heading, years: years ? [...years] : null, story_layer: layer });
    }

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/studio?tab=scenes');
    await chooseProject(page, project.id);
    const cards = page.locator('article[id^="scene-"]');
    await expect(cards).toHaveCount(3, { timeout: 30_000 });
    await expect(cards.first()).toContainText('1964 · FLASHBACK');

    await page.getByLabel('Era').selectOption({ label: '1962 (1)' });
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('1962');

    await page.getByLabel('Era').selectOption({ label: 'All eras' });
    await page.getByRole('button', { name: 'Sort by era' }).click();
    await expect(cards.first()).toContainText('1962');
    await expect(cards.last()).toContainText('INT. HOUSE - NOW');
    await page.screenshot({ path: '.r351-pwout/era-1280.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: '.r351-pwout/era-390.png' });
  });
});
