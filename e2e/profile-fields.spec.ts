// The profile form's text fields: what is typed is saved and is there after a reload.
import { test, expect, signInAs } from './support/stack';

test('profile text fields save and come back', async ({ page, stack }) => {
  const tag = Date.now().toString(36);
  const user = await stack.createUser({ email: `pf.${tag}@journey.test`, password: 'Shot-local-only-1!', username: `pf${tag}` });
  await signInAs(page, user);
  await page.goto('/profile');
  const typed: [string, string][] = [
    ['your_handle', `renamed${tag}`],
    ['Los Angeles, CA', 'Toronto'],
    ['Tell the community', 'I cut picture.'],
    ['handle#0000', 'cutter'],
    ['https://...', 'http://127.0.0.1:3000/icon.png'],
  ];
  await expect(page.getByPlaceholder('your_handle')).toHaveValue(`pf${tag}`, { timeout: 30_000 });
  for (const [placeholder, value] of typed) await page.getByPlaceholder(placeholder).fill(value);
  await expect(page.getByLabel('Username', { exact: true })).toHaveValue(`renamed${tag}`);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  for (const [placeholder, value] of typed) await expect(page.getByPlaceholder(placeholder)).toHaveValue(value, { timeout: 30_000 });
});
