import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// The editor's Scenes rail: INT/EXT and Day/Night filter, compact density kept on the device, and the phone sheet's
// Project section remembering that it was closed. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const SCRIPT = Array.from({ length: 6 }, (_, i) => {
  const place = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'ECHO', 'FOXTROT'][i];
  return `${i % 2 ? 'EXT' : 'INT'}. ${place} - ${i < 3 ? 'DAY' : 'NIGHT'}\n\nMAYA\nLine ${i}.\n`;
}).join('\n');

test.describe('Scene rail filter and density (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const me = { id: '', email: `rail.${TAG}@journey.test` };
  let projectId = '';
  let scriptId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    me.id = (await stack.createUser({ email: me.email, password: PASSWORD, username: `rail${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Rail ${TAG}`, creator_id: me.id }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Six', content: SCRIPT, project_id: projectId, created_by: me.id, last_edited_by: me.id }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('created_by', me.id);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('desktop: filters, compact density sticks across a reload', async ({ page }, info) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1400, height: 900 });
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?view=write&script=${scriptId}`);
    await expect(page.locator('[data-reorder="nav"]')).toHaveCount(6, { timeout: 30_000 });
    await page.screenshot({ path: info.outputPath('rail-desktop.png') });
    await page.getByRole('button', { name: 'EXT', exact: true }).click();
    await expect(page.locator('[data-reorder="nav"]')).toHaveCount(3);
    await page.getByRole('button', { name: 'Night', exact: true }).click();
    await expect(page.locator('[data-reorder="nav"]')).toHaveCount(2);
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.locator('[data-reorder="nav"]')).toHaveCount(6);
    await page.getByRole('button', { name: 'Show compact scene cards' }).click();
    await page.screenshot({ path: info.outputPath('rail-compact.png') });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Show roomy scene cards' })).toBeVisible({ timeout: 30_000 });
  });

  test('phone: the identity sheet remembers a closed Project section', async ({ browser }, info) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?view=write&script=${scriptId}`);
    await page.getByRole('button', { name: /Opens project, script and scenes/ }).click();
    await expect(page.getByText('Scenes · 6')).toBeVisible({ timeout: 30_000 }); // the phone rail lists the scenes too
    const toggle = page.getByRole('button', { name: 'Project', exact: true });
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.screenshot({ path: info.outputPath('rail-phone-open.png') });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await page.reload();
    await page.getByRole('button', { name: /Opens project, script and scenes/ }).click();
    await expect(page.getByRole('button', { name: 'Project', exact: true })).toHaveAttribute('aria-expanded', 'false');
    await page.screenshot({ path: info.outputPath('rail-phone-closed.png') });
    await ctx.close();
  });
});

test.describe('Google contact picker on a location (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  const me = { id: '', email: `gpick.${TAG}@journey.test` };
  let projectId = '';
  let admin: SupabaseClient;
  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    me.id = (await stack.createUser({ email: me.email, password: PASSWORD, username: `gpick${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Gpick ${TAG}`, creator_id: me.id, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('scripts').insert({ title: 'Six', content: SCRIPT, project_id: projectId, created_by: me.id, last_edited_by: me.id });
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('created_by', me.id);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('picking a Google contact fills the location contact (Google answered by the test)', async ({ page }, info) => {
    test.setTimeout(120_000);
    await page.route('**/api/google/contacts**', (r) => r.fulfill({ json: { contacts: [{ name: 'Maya Ortiz', email: 'maya@example.com', phone: '555 0100' }] } }));
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto('/studio?tab=production&view=locations');
    await chooseProject(page, projectId);
    await page.getByRole('button', { name: /^ALPHA/ }).click({ timeout: 30_000 });
    await page.getByRole('button', { name: 'From Google contacts' }).click();
    await page.getByLabel('Search your Google contacts').fill('maya');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /Maya Ortiz/ }).click();
    await page.screenshot({ path: info.outputPath('locations-picker.png') });
    await expect(page.getByLabel(/Contact \(name, phone\)/)).toHaveValue('Maya Ortiz, 555 0100');
  });
});
