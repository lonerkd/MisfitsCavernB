import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// An admin changes who writes a record type, and adds, edits and removes a budget
// template, without SQL; a member's writes are refused. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const TEMPLATE = `Doc ${TAG}`;

test.describe.serial('Admin catalogue screens (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const users = { boss: { id: '', email: `cs.boss.${TAG}@journey.test` }, member: { id: '', email: `cs.mem.${TAG}@journey.test` } };

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const [name, u] of Object.entries(users)) u.id = (await stack.createUser({ email: u.email, password: PASSWORD, username: `cs${name}${TAG}` })).id;
    await admin.from('profiles').update({ is_admin: true }).eq('id', users.boss.id);
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('budget_templates').delete().eq('name', TEMPLATE);
    await admin.from('production_record_departments').delete().eq('kind', 'soundReports').eq('department', 'Camera');
    for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id);
  });

  test('an admin lets a department write a record type, then takes it back', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: users.boss.email, password: PASSWORD });
    await page.goto('/admin/departments');
    const row = page.getByRole('listitem', { name: 'Sound reports' });
    const pairs = async () => (await admin.from('production_record_departments').select('department').eq('kind', 'soundReports')).data?.map((r) => r.department).sort();
    await expect(row).toBeVisible({ timeout: 30_000 });
    await row.getByRole('combobox').selectOption('Camera');
    await expect(page.getByText('Camera added to sound reports')).toBeVisible({ timeout: 20_000 });
    expect(await pairs()).toEqual(['Camera', 'Sound']);
    await row.getByRole('button', { name: 'Remove Camera from Sound reports' }).click();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByText('Camera removed from sound reports')).toBeVisible({ timeout: 20_000 });
    expect(await pairs()).toEqual(['Sound']);
  });

  test('an admin adds, edits and removes a budget template', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: users.boss.email, password: PASSWORD });
    await page.goto('/admin/budget-templates');
    const saved = async () => (await admin.from('budget_templates').select('lines').eq('name', TEMPLATE).maybeSingle()).data;
    await page.getByRole('button', { name: 'New template' }).click({ timeout: 30_000 });
    const form = page.getByRole('form', { name: 'New template' });
    await form.getByLabel('Name', { exact: true }).fill(TEMPLATE);
    await form.getByLabel('Line 1 name').fill('Archive');
    await form.getByLabel('Line 1 amount').fill('400');
    await form.getByRole('button', { name: 'Save template' }).click();
    await expect(page.getByText(`Saved ${TEMPLATE}`)).toBeVisible({ timeout: 20_000 });
    expect((await saved())?.lines).toEqual([{ category: '', name: 'Archive', amount: 400, above_the_line: false }]);

    await page.getByRole('button', { name: `Edit ${TEMPLATE}` }).click();
    await page.getByLabel('Line 1 amount').fill('450');
    await page.getByRole('button', { name: 'Save template' }).click();
    await expect.poll(async () => (await saved())?.lines?.[0]?.amount, { timeout: 20_000 }).toBe(450);

    await page.getByRole('button', { name: `Remove ${TEMPLATE}` }).click();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect.poll(saved, { timeout: 20_000 }).toBeNull();
  });

  test('the database refuses a member’s writes', async ({ stack }) => {
    const asMember = stack.anonClient();
    await asMember.auth.signInWithPassword({ email: users.member.email, password: PASSWORD });
    expect((await asMember.from('budget_templates').insert({ name: `sneaky ${TAG}` })).error).not.toBeNull();
    expect((await asMember.from('production_record_departments').insert({ kind: 'soundReports', department: 'Camera' })).error).not.toBeNull();
    expect((await asMember.from('production_record_departments').delete().eq('kind', 'soundReports').select()).data).toEqual([]);
  });
});
