// BACKLOG 4.13: a table save made with no connection is kept on the device, sent when the connection is back, and never
// overwrites a newer change made meanwhile: that one is kept, said so in Settings, and "Apply mine" puts ours back.
// Opt-in: E2E_LOCAL_STACK=1.
import { test, expect, signInAs } from './support/stack';
import { chooseProject } from './support/project';

test('a change made offline is sent on reconnect, and a newer one online is not overwritten without asking', async ({ page, context, stack }) => {
  test.setTimeout(240_000);
  const sam = await stack.createUser({ label: 'offwrite' });
  const project = await stack.createProject(sam, { title: `Offline writes ${stack.tag}`, status: 'pre-production' });
  await signInAs(page, sam);
  await page.goto('/studio?tab=production&view=world');
  await chooseProject(page, project.id);
  const world = page.getByRole('group', { name: 'World' });
  const addRule = async (text: string) => {
    await world.getByLabel('Rule').fill(text);
    await world.getByLabel('Rule').locator('xpath=ancestor::div[button][1]').getByRole('button', { name: 'Add' }).click();
  };
  const stored = async () => JSON.stringify((await stack.admin.from('worlds').select('*').eq('project_id', project.id)).data);
  const waiting = page.getByText(/changes? saved on this device/).first();

  await expect(world.getByLabel('Rule')).toBeVisible({ timeout: 40_000 });
  await addRule('Written online');
  await expect.poll(stored, { timeout: 20_000 }).toContain('Written online');

  await context.setOffline(true);
  await addRule('Written offline');
  await expect(waiting).toBeVisible({ timeout: 20_000 });
  expect(await stored()).not.toContain('Written offline');
  await context.setOffline(false);
  await expect.poll(stored, { timeout: 60_000 }).toContain('Written offline');
  await expect(waiting).toHaveCount(0, { timeout: 30_000 });

  // The same row changes on the server while this device is away: the newer change stays.
  await context.setOffline(true);
  await addRule('Mine, made offline');
  await expect(waiting).toBeVisible({ timeout: 20_000 });
  await new Promise((r) => setTimeout(r, 1500));
  const theirs = await stack.admin.from('worlds').update({ updated_at: new Date().toISOString() }).eq('project_id', project.id);
  expect(theirs.error).toBeNull();
  await context.setOffline(false);
  await expect(page.getByText(/newer change/i).first()).toBeVisible({ timeout: 60_000 });
  expect(await stored()).not.toContain('Mine, made offline');

  await page.goto('/settings');
  const apply = page.getByRole('button', { name: 'Apply mine' });
  await expect(apply).toBeVisible({ timeout: 30_000 });
  // Settings is still filling in above the list, so a click can land as the row moves: click until the question is up.
  const ask = page.getByRole('alertdialog');
  await expect(async () => {
    if (!(await ask.isVisible())) await apply.click({ timeout: 5_000 });
    await expect(ask).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 45_000 });
  await ask.getByRole('button', { name: 'Apply mine' }).click();
  await expect.poll(stored, { timeout: 60_000 }).toContain('Mine, made offline');
  await expect(apply).toHaveCount(0);
});
