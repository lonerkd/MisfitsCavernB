import { test, expect, stackEnabled, stackSkipReason } from './support/stack';
import { chooseProject } from './support/project';

// Animation and Anime read as a film and a series in the story tools, not as an unknown form (3.80 G). Opt-in: E2E_LOCAL_STACK=1.
test.describe('Story tools on an Anime project (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the interview opens with the series words', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const me = await stack.createUser({ label: 'anime' });
    const project = await stack.createProject(me, { title: `Anime ${stack.tag}`, project_type: 'Anime' });
    const script = await stack.insert('scripts', { title: 'Cour one', content: 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n', project_id: project.id, created_by: me.id, last_edited_by: me.id });
    await stack.signIn(page, me);
    await page.goto('/studio');
    await chooseProject(page, project.id);
    await page.goto(`/editor?view=write&script=${script.id}`);
    await page.getByRole('tab', { name: 'Outline' }).first().click({ timeout: 40_000 });
    await page.getByRole('button', { name: 'Interview', exact: true }).click();
    await expect(page.getByText('Question 1 of')).toBeVisible();
    await expect(page.getByText('What is the show, and this episode, in one sentence?')).toBeVisible();
  });
});
