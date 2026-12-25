import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';
import { chooseProject } from './support/project';

// The story interview (BACKLOG 3.25), end to end: answer a question, reload and be
// resumed where the answers stop, finish, and land in the script with a skeleton that
// persists and is not doubled by a second apply. Opt-in: E2E_LOCAL_STACK=1.
const BASE = 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n';
const ANSWERS = ['A keeper loses the sea', 'Keep the light on', 'Let someone in', 'The harbour board', 'Duty hides', 'Bittersweet'];

test.describe('Story interview (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let me: QaUser;
  let projectId = '';
  let scriptId = '';

  test.beforeAll(async ({ stack }) => {
    me = await stack.createUser({ label: 'interview' });
    projectId = (await stack.createProject(me, { title: `Interview ${stack.tag}` })).id;
    scriptId = (await stack.insert('scripts', { title: 'Keeper', content: BASE, project_id: projectId, created_by: me.id, last_edited_by: me.id })).id;
  });

  test('answers resume after a reload, and the skeleton lands once', async ({ page, stack }) => {
    test.setTimeout(180_000);
    await stack.signIn(page, me);
    await page.goto('/studio');
    await chooseProject(page, projectId);

    // The interview's own save note, beside its heading (the editor's save pill also says Saved).
    const interviewSaved = () => page.getByRole('heading', { name: 'Story interview' }).locator('..').getByText('Saved', { exact: true });
    const openInterview = async () => {
      await page.goto(`/editor?view=write&script=${scriptId}`);
      await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(BASE, { timeout: 30_000 });
      await page.getByRole('tab', { name: 'Outline' }).first().click();
      await page.getByRole('button', { name: 'Interview', exact: true }).click();
    };

    await openInterview();
    await expect(page.getByText('Question 1 of 7')).toBeVisible();
    await expect(page.getByText(/Why we ask/)).toBeVisible();

    for (const a of ANSWERS) {
      await page.getByRole('textbox').last().fill(a);
      await page.getByRole('button', { name: 'Next' }).click();
    }
    await expect(page.getByText('Question 7 of 7')).toBeVisible();
    await expect(interviewSaved()).toBeVisible({ timeout: 10_000 });

    // A reload resumes at the question that is still open.
    await openInterview();
    await expect(page.getByText('Question 7 of 7')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('6 of 7 answered')).toBeVisible();

    await page.getByRole('textbox').last().fill('The vote\nThe storm\nThe boat he cannot reach\nThe light goes out\nHe is not alone\nThe dark');
    await expect(interviewSaved()).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Review', exact: true }).click();
    await expect(page.getByRole('button', { name: /Add 6 scenes to the script/ })).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: /Add 6 scenes to the script/ }).click();

    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    await page.getByRole('tab', { name: 'Write', exact: true }).first().click();
    await expect(script).toHaveValue(/INT\. TBD - DAY/);
    const value = await script.inputValue();
    expect(value.startsWith(BASE.trimEnd())).toBe(true);
    expect(value.match(/INT\. TBD - DAY/g)).toHaveLength(6);

    // The skeleton is in the database, and a reload still shows it (3.25's done-when: it persists).
    await expect.poll(async () => {
      const { data } = await stack.admin.from('scripts').select('content').eq('id', scriptId).single();
      return ((data as { content: string } | null)?.content.match(/INT\. TBD - DAY/g) ?? []).length;
    }, { timeout: 30_000 }).toBe(6);
    await page.goto(`/editor?view=write&script=${scriptId}`);
    await expect(script).toHaveValue(/INT\. TBD - DAY/, { timeout: 30_000 });
    expect((await script.inputValue()).match(/INT\. TBD - DAY/g)).toHaveLength(6);
    await page.getByRole('tab', { name: 'Outline' }).first().click();
    await page.getByRole('button', { name: 'Interview', exact: true }).click();

    // Reopened after the reload, the finished interview opens on its review; applying again adds nothing.
    await page.getByRole('button', { name: /Add 6 scenes to the script/ }).click();
    await expect(page.getByText('Every beat of this skeleton is already in the script.')).toBeVisible();
    await page.getByRole('tab', { name: 'Write', exact: true }).first().click();
    expect((await script.inputValue()).match(/INT. TBD - DAY/g)).toHaveLength(6);
  });
});
