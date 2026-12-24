import { test, expect, stackEnabled, stackSkipReason } from './support/stack';

// A signing link, as the stranger it was sent to: signed out, read, sign or decline, and see it recorded (BACKLOG 3.49).

test.skip(!stackEnabled, stackSkipReason);

test.describe('signing link, signed out', () => {
  let projectId = '';
  let ownerId = '';

  test.beforeAll(async ({ stack }) => {
    const owner = await stack.createUser({ label: 'signer' });
    ownerId = owner.id;
    ({ id: projectId } = await stack.createProject(owner, { title: 'Signing Journey' }));
  });

  const request = async (stack: { insert: <T extends { id: string }>(table: string, row: Record<string, unknown>) => Promise<T> }, title: string) =>
    stack.insert<{ id: string; token: string }>('signing_requests', { project_id: projectId, title, body: 'I agree to appear on camera.', signer_label: 'Maya Ortiz', created_by: ownerId });

  test('reads the document and signs it; the record holds the name and it stays signed', async ({ page, stack }) => {
    const req = await request(stack, 'Appearance release');
    await page.goto(`/sign/${req.token}`);
    await expect(page.getByRole('article', { name: 'The document' })).toHaveText('I agree to appear on camera.');

    const sign = page.getByRole('button', { name: 'Sign', exact: true });
    await sign.click();
    await expect(page.getByRole('alert').filter({ hasText: 'full name' })).toBeVisible();
    await page.getByLabel('Your full name').fill('Maya Ortiz');
    await sign.click();
    await expect(page.getByRole('alert').filter({ hasText: 'Tick the box' })).toBeVisible();
    await page.getByRole('checkbox').check();
    await sign.click();
    await expect(page.getByRole('status').filter({ hasText: 'Signed by Maya Ortiz' })).toBeVisible();

    const row = await stack.admin.from('signing_requests').select('status, signed_name').eq('id', req.id).single();
    expect(row.data).toEqual({ status: 'signed', signed_name: 'Maya Ortiz' });

    await page.reload();
    await expect(page.getByRole('status').filter({ hasText: 'Signed by Maya Ortiz' })).toBeVisible();
    await expect(sign).toHaveCount(0);
  });

  test('declines with a reason; the record keeps it', async ({ page, stack }) => {
    const req = await request(stack, 'Location release');
    await page.goto(`/sign/${req.token}`);
    await page.getByRole('button', { name: 'I don’t agree' }).click();
    await page.getByLabel('Tell the production why (optional)').fill('Not at this rate');
    await page.getByRole('button', { name: 'Decline', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'You declined' })).toBeVisible();

    const row = await stack.admin.from('signing_requests').select('status, decline_reason').eq('id', req.id).single();
    expect(row.data).toEqual({ status: 'declined', decline_reason: 'Not at this rate' });
  });

  test('a link that does not exist says so', async ({ page }) => {
    await page.goto('/sign/no-such-token');
    await expect(page.getByRole('heading', { name: 'This link isn’t available' })).toBeVisible();
  });
});
