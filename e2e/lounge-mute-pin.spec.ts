import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 3.28: a person pins and mutes a channel from its row; the choice follows the account (it survives a reload),
// a pinned channel leads its group, and a muted one shows no unread count. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Lounge pin and mute (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('pin leads the group, mute silences the count, both survive a reload', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = { email: `lpin-owner.${TAG}@journey.test` };
    const crew = { email: `lpin-crew.${TAG}@journey.test` };
    const ownerId = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `lpo${TAG}` })).id;
    const crewId = (await stack.createUser({ email: crew.email, password: PASSWORD, username: `lpc${TAG}` })).id;
    const projectId = (await stack.admin.from('projects').insert({ title: `Pin ${TAG}`, creator_id: ownerId, status: 'production' }).select('id').single()).data!.id;
    await stack.admin.from('project_crew').insert({ project_id: projectId, user_id: crewId, craft: 'Gaffer', status: 'confirmed' });
    const a = `aaa-${TAG}`; const z = `zzz-${TAG}`;
    const chA = (await stack.admin.from('channels').insert({ project_id: projectId, name: a, created_by: ownerId }).select('id').single()).data!.id;
    await stack.admin.from('channels').insert({ project_id: projectId, name: z, created_by: ownerId });
    try {
      await signInAs(page, { email: owner.email, password: PASSWORD });
      await page.goto('/lounge');
      await page.evaluate((id) => localStorage.setItem('mc_active_project', id), projectId);
      await page.goto('/lounge');

      const rows = () => page.locator('[data-area="productions"] button.mc-lounge-row');
      await expect(page.getByRole('button', { name: z, exact: true })).toBeVisible({ timeout: 20_000 });
      await page.getByRole('button', { name: `Pin ${z}` }).click({ force: true });
      await expect(rows().first()).toHaveAccessibleName(`${z}, pinned`);

      await page.getByRole('button', { name: `Mute ${a}` }).click({ force: true });
      await stack.admin.from('messages').insert({ sender_id: crewId, channel_uuid: chA, content: 'Quiet please' });
      await page.waitForTimeout(2500);
      await expect(page.getByRole('button', { name: `${a}, muted` })).toBeVisible();
      await expect(page.getByRole('button', { name: new RegExp(`^${a}.*unread`) })).toHaveCount(0);

      await page.reload();
      await expect(rows().first()).toHaveAccessibleName(`${z}, pinned`);
      await expect(page.getByRole('button', { name: `${a}, muted` })).toBeVisible();
    } finally {
      await stack.admin.from('projects').delete().eq('id', projectId);
    }
  });
});
