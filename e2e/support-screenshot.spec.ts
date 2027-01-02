import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.28 (b): a person attaches a screenshot to a reply on their support case and sees it in the conversation.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');

test.describe('Support screenshot (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('attach a picture to a reply and see it in the thread', async ({ page, stack }) => {
    const email = `shot.${TAG}@journey.test`;
    const user = await stack.createUser({ email, password: PASSWORD, username: `shot${TAG}` });
    const kase = (await stack.admin.from('support_cases').insert({ subject: `Shot ${TAG}`, opened_by: user.id }).select('id').single()).data!.id;
    await stack.admin.from('support_case_messages').insert({ case_id: kase, author_id: user.id, body: 'First message.' });
    try {
      await signInAs(page, { email, password: PASSWORD });
      await page.goto(`/hub/help/${kase}`);
      await page.getByLabel('Attach a screenshot (optional)', { exact: true }).setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: PNG });
      await page.getByLabel('Reply').fill('Here is what I see.');
      await page.getByRole('button', { name: 'Send' }).click();
      await expect(page.getByRole('img', { name: 'Screenshot attached to this message' })).toBeVisible({ timeout: 20_000 });
    } finally {
      await stack.admin.from('support_cases').delete().eq('id', kase);
    }
  });
});
