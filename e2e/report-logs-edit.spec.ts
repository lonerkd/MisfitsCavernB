import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// P4 (backlog 3.58): the report logs can be corrected in place and say what they are for when empty. Sound and camera reports.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe.serial('Report logs: empty state and in-place edit (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const owner = { id: '', email: `rl-owner.${TAG}@journey.test` };
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `rlowner${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Reports ${TAG}`, creator_id: owner.id, status: 'production', project_type: 'Short Film' }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (admin && projectId) await admin.from('projects').delete().eq('id', projectId);
    if (admin && owner.id) await admin.auth.admin.deleteUser(owner.id);
  });

  test('a sound take is logged, corrected in place, and the empty state shows first', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto(`/studio?tab=production&view=sound&project=${projectId}`);
    await expect(page.getByText('No takes logged yet')).toBeVisible({ timeout: 40_000 });
    await page.getByPlaceholder('1A').fill('1A');
    await page.getByPlaceholder('Boom + lav').fill('Boom');
    await page.getByRole('button', { name: /Log/ }).click();
    await expect(page.getByText('Boom', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('No takes logged yet')).toHaveCount(0);
    await page.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit this record' });
    await form.getByLabel('Mic / input').fill('Boom + lav');
    await form.getByRole('button', { name: /Save/ }).click();
    await expect(page.getByText('Boom + lav')).toBeVisible({ timeout: 20_000 });
    await page.reload();
    await expect(page.getByText('Boom + lav')).toBeVisible({ timeout: 30_000 });
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/sound-edit.png` });
  });

  test('a camera shot is corrected in place too', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto(`/studio?tab=production&view=camera&project=${projectId}`);
    await expect(page.getByText('No camera reports yet')).toBeVisible({ timeout: 40_000 });
    await page.getByLabel('Shot').first().fill('12A');
    await page.getByRole('button', { name: /Log/ }).click();
    await expect(page.getByText('12A', { exact: true })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit this record' });
    await form.getByLabel('Lens').fill('35mm');
    await form.getByRole('button', { name: /Save/ }).click();
    await expect(page.getByText('35mm')).toBeVisible({ timeout: 20_000 });
  });

  test('a rehearsal is corrected in place, and the empty state shows first', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto(`/studio?tab=production&view=rehearsal&project=${projectId}`);
    await expect(page.getByText('No rehearsals scheduled yet')).toBeVisible({ timeout: 40_000 });
    await page.getByPlaceholder('Cast names').fill('Ana, Ben');
    await expect(page.getByPlaceholder('Cast names')).toHaveValue('Ana, Ben');
    await page.getByRole('button', { name: /Schedule/ }).click();
    await expect(page.getByText('Ana, Ben')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Edit' }).click();
    const form = page.getByRole('form', { name: 'Edit this record' });
    await form.getByLabel('Cast called').fill('Ana, Ben, Cy');
    await form.getByRole('button', { name: /Save/ }).click();
    await expect(page.getByText('Ana, Ben, Cy')).toBeVisible({ timeout: 20_000 });
    await page.reload();
    await expect(page.getByText('Ana, Ben, Cy')).toBeVisible({ timeout: 30_000 });
  });

  for (const [view, title] of [['extras', 'No extras booked yet'], ['stills', 'No stills logged yet'], ['editorial', 'Nothing handed to editorial yet'], ['spotting', 'No spotting notes yet'], ['vfx', 'No VFX shots yet'], ['claims', 'No insurance claims'], ['colour', 'No looks yet'], ['titles', 'No credits yet']] as const) {
    test(`the ${view} log says what it is for when empty`, async ({ page }) => {
      test.setTimeout(100_000);
      await signInAs(page, { email: owner.email, password: PASSWORD });
      await page.goto(`/studio?tab=production&view=${view}&project=${projectId}`);
      await expect(page.getByRole('paragraph').filter({ hasText: title }).or(page.getByText(title, { exact: true })).first()).toBeVisible({ timeout: 40_000 });
    });
  }
});
