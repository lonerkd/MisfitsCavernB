import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// A brief question asked where it matters: the owner opens Crew, answers the
// open question in one tap (the project's brief saves it), the row says it
// was saved, and Undo takes the answer back. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Ask in place (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  const owner = { id: '', email: `ask-owner.${TAG}@journey.test` };
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `ask${TAG}` })).id;
    projectId = (await stack.admin.from('projects').insert({ title: `Ask ${TAG}`, creator_id: owner.id, status: 'production', project_type: 'Short Film' }).select('id').single()).data!.id;
  });

  test('the owner answers a question in Crew, and takes it back', async ({ page, stack }) => {
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}&tab=production&view=crew`);
    const ask = page.getByTestId('ask-in-place');
    await expect(ask).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: '/tmp/ask-before.png' });
    await ask.getByRole('radio').first().or(ask.getByRole('button').first()).click();
    await expect(ask.getByText('Saved, and the suite has fitted itself to it.')).toBeVisible();
    await expect.poll(async () => ((await stack.admin.from('project_brief').select('question').eq('project_id', projectId)).data ?? []).length).toBe(1);
    await page.screenshot({ path: '/tmp/ask-after.png' });
    await ask.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(async () => ((await stack.admin.from('project_brief').select('question').eq('project_id', projectId)).data ?? []).length).toBe(0);
  });
});
