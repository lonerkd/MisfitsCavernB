import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// "Why this?" on Home's brain line: the owner of a project with a scene whose
// place is not locked down sees the line, opens the reason, and it names what
// the brain read and what it found. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Why this? (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  const owner = { id: '', email: `why-owner.${TAG}@journey.test` };
  let title = '';

  test.beforeAll(async ({ stack }) => {
    const admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `why${TAG}` })).id;
    title = `Why ${TAG}`;
    const projectId = (await admin.from('projects').insert({ title, creator_id: owner.id, status: 'production' }).select('id').single()).data!.id;
    const scriptId = (await admin.from('scripts').insert({ title: 'Why', content: 'INT. LIGHTHOUSE - NIGHT\n', project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
    await admin.from('scenes').insert({ project_id: projectId, script_id: scriptId, ordinal: 0, scene_number: 1, title: 'INT. LIGHTHOUSE - NIGHT', heading: 'INT. LIGHTHOUSE - NIGHT', shoot_day: 1 });
  });

  test('the owner opens the reason behind the brain\'s line', async ({ page }) => {
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto('/');
    const button = page.getByRole('button', { name: 'Why this?' }).first();
    await expect(button).toBeVisible({ timeout: 30_000 });
    await button.click();
    const why = page.getByTestId('brain-why').first();
    await expect(why).toContainText('Read the scenes');
    await expect(why).toContainText('holds up');
    await page.screenshot({ path: '/tmp/brain-why.png' });
  });
});
