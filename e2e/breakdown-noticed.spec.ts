import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.10: elements named in plain words. Nothing in this scene is in CAPITALS, yet the breakdown panel offers the
// revolver, the horse and the fight (from "punches"), each in its category; accepting the fight files a Stunts element
// and tags the scene. Opt-in: E2E_LOCAL_STACK=1. Screenshots go where SHOTS points.

const SCRIPT = [
  'INT. STABLE - NIGHT', '', 'Sam saddles the horse. Ben steps in and punches him. Sam draws a revolver.', '',
  'SAM', 'Get out.', '', 'BEN', 'Not without the horse.', '', 'SAM', 'Then we wait.', '', 'BEN', 'Fine.', '',
].join('\n');
// Each cue twice: a cue read once is a doubtful read, and a doubtful scene is offered only what the project already knows.

test.describe('Breakdown suggestions from plain words (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the panel offers what the action names, and accepting files it in its category', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'noticed' });
    const project = await stack.createProject(owner, { title: `Stable ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Stable', content: SCRIPT, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(SCRIPT, { timeout: 30_000 });
    await editor.evaluate((el: HTMLTextAreaElement) => { el.focus(); el.setSelectionRange(25, 25); el.dispatchEvent(new Event('select', { bubbles: true })); });
    await expect(page.getByText('Scene 1 breakdown')).toBeVisible({ timeout: 30_000 });
    await page.getByRole('switch', { name: 'Tag mode' }).click();

    await expect(page.getByRole('button', { name: /^Tag Horse as Vehicles & animals$/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: /^Tag Revolver as Props$/ })).toBeVisible();
    const fight = page.getByRole('button', { name: /^Tag Fight as Stunts$/ });
    await expect(fight).toBeVisible();
    await expect(page.getByText('named in the action (“punches”)')).toBeVisible();
    if (process.env.SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.SHOTS}/breakdown-noticed.png` }); }

    await fight.click();
    await expect.poll(async () => {
      const { data } = await stack.admin.from('breakdown_elements').select('name, breakdown_categories(key)').eq('project_id', project.id);
      return data?.map((e) => `${e.name}:${(e.breakdown_categories as unknown as { key: string } | null)?.key}`);
    }, { timeout: 30_000 }).toEqual(['Fight:stunts']);
    await expect(page.getByRole('button', { name: /^Tag Fight as Stunts$/ })).toBeHidden();
  });
});
