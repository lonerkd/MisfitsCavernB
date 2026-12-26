import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// Admin A1 and A2 (backlog 3.58): the audit search runs over the whole log in the database (a row older than the
// first page is found), a saved filter narrows to a kind of action, and a support case shows its member's context
// (account and the errors their browser reported). Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe.serial('Admin audit search and support context (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const boss = { id: '', email: `as-boss.${TAG}@journey.test` };
  const member = { id: '', email: `as-mem.${TAG}@journey.test`, name: `asmem${TAG}` };
  const NEEDLE = `needle-${TAG}`;
  const ERR = `Context error ${TAG}`;
  const SUBJECT = `Context case ${TAG}`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    boss.id = (await stack.createUser({ email: boss.email, password: PASSWORD, username: `asboss${TAG}` })).id;
    member.id = (await stack.createUser({ email: member.email, password: PASSWORD, username: member.name })).id;
    await admin.from('profiles').update({ is_admin: true }).eq('id', boss.id);
    // The needle is the oldest row; 60 newer ones push it past the first page of 50.
    await admin.from('audit_logs').insert({ action: 'admin_action', resource_type: 'test', resource_id: NEEDLE, user_id: boss.id, created_at: '2020-01-01T00:00:00Z' });
    await admin.from('audit_logs').insert(Array.from({ length: 60 }, (_, i) => ({ action: 'user_login', resource_type: 'user', resource_id: `filler-${TAG}-${i}`, user_id: boss.id })));
    await admin.from('client_errors').insert({ kind: 'window', message: ERR, path: '/somewhere', user_id: member.id });
    await admin.from('support_cases').insert({ opened_by: member.id, subject: SUBJECT, status: 'open' });
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('audit_logs').delete().or(`resource_id.eq.${NEEDLE},resource_id.like.filler-${TAG}-%`);
    await admin.from('client_errors').delete().eq('message', ERR);
    await admin.from('support_cases').delete().eq('subject', SUBJECT);
    for (const who of [boss, member]) if (who.id) await admin.auth.admin.deleteUser(who.id);
  });

  test('the audit search finds a row on a later page, and a saved filter narrows to its actions', async ({ page }) => {
    test.setTimeout(180_000);
    await signInAs(page, { email: boss.email, password: PASSWORD });
    await page.goto('/admin/audit-logs');
    const search = page.getByRole('textbox', { name: 'Search', exact: true });
    await expect(search).toBeVisible({ timeout: 30_000 });
    await search.fill(NEEDLE);
    await expect(page.getByText(NEEDLE).first()).toBeVisible({ timeout: 20_000 });
    await search.fill('');
    await page.getByRole('button', { name: 'Admin actions' }).click();
    await expect(page.getByRole('button', { name: 'Admin actions' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(NEEDLE).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(`filler-${TAG}-0`)).toHaveCount(0);
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/audit.png` });
  });

  test('on a phone the audit search keeps its width and the action filter drops under it (3.89)', async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAs(page, { email: boss.email, password: PASSWORD });
    await page.goto('/admin/audit-logs');
    const search = page.getByRole('textbox', { name: 'Search', exact: true });
    await expect(search).toBeVisible({ timeout: 30_000 });
    expect((await search.boundingBox())!.width).toBeGreaterThan(200);
    const filter = page.getByRole('combobox', { name: 'Filter by action' });
    const fb = (await filter.boundingBox())!;
    expect(fb.x + fb.width).toBeLessThanOrEqual(390);
    await page.screenshot({ path: 'test-results/audit-phone.png' });
  });

  test('a support case shows the member and their recent errors beside the thread', async ({ page }) => {
    test.setTimeout(180_000);
    await signInAs(page, { email: boss.email, password: PASSWORD });
    await page.goto('/admin/support');
    await page.getByRole('button', { name: new RegExp(SUBJECT) }).click({ timeout: 30_000 });
    const ctx = page.getByRole('complementary', { name: 'Member context' });
    await expect(ctx).toContainText(`@${member.name}`, { timeout: 20_000 });
    await expect(ctx).toContainText(ERR);
    if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/support.png` });
  });
});
