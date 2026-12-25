import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import { chromium } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// On a shoot day the island's "On set · Day N" also says where the day is: the phase, the time on set, and what is
// left to the planned wrap (BACKLOG 4.1, On set's day clock). Real browser, real local Supabase, real set log.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const pad = (n: number) => String(n).padStart(2, '0');
const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

test.describe('The island says where the shoot day is (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId = '';
  let projectId = '';
  const email = `onclock.${TAG}@journey.test`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    userId = (await stack.createUser({ email, password: PASSWORD, username: `onclock${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Clock ${TAG}`, creator_id: userId, status: 'production' }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('on set today: rolling, hours on set, and time to wrap, then over', async () => {
    test.setTimeout(150_000);
    // Every time is built from noon today and the browser's clock is pinned to that noon after sign-in, so "3 hours ago" and "1 hour
    // from now" are the same calendar day whatever the real hour is (the test used to skip itself near midnight).
    const real = new Date();
    const now = new Date(real.getFullYear(), real.getMonth(), real.getDate(), 12, 0, 0);
    const callAt = new Date(now.getTime() - 3 * 3600_000);
    const wrapPlan = new Date(now.getTime() + 60 * 60_000);

    const sheet = (await admin.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: local(now), general_call: hhmm(callAt), estimated_wrap: `${hhmm(wrapPlan)}:00` }).select('id').single()).data!.id;
    await admin.from('set_log').insert([
      { project_id: projectId, call_sheet_id: sheet, kind: 'call', at: callAt.toISOString(), created_by: userId },
      { project_id: projectId, call_sheet_id: sheet, kind: 'rolling', at: new Date(now.getTime() - 2 * 3600_000).toISOString(), created_by: userId },
    ]);

    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email: email, password: PASSWORD });
      await page.clock.setFixedTime(now); // after sign-in: a session checked against a pinned clock does not complete
      await page.goto('/studio?tab=production&view=onset');
      await chooseProject(page, projectId);
      await page.goto('/today');

      const island = page.getByRole('navigation', { name: 'Suite' });
      await expect(island.getByRole('button', { name: /On set · Day 1, Rolling · 3h( \d\dm)? on set · (\d+h( \d\dm)?|\d+m) to wrap$/ })).toBeVisible({ timeout: 30_000 });

      // The planned wrap passes while the crew is still rolling: it says how far over.
      await admin.from('call_sheets').update({ estimated_wrap: `${hhmm(new Date(now.getTime() - 20 * 60_000))}:00` }).eq('id', sheet);
      await expect(island.getByRole('button', { name: /On set · Day 1, Rolling · .* on set · (1\d|2\d)m over$/ })).toBeVisible({ timeout: 75_000 });

      // It is held with its controls: Wrap asks first, stamps the day, and the island lets go.
      await expect(island.getByRole('button', { name: 'Step out' })).toBeVisible();
      await island.getByRole('button', { name: 'Wrap', exact: true }).click({ timeout: 15_000 });
      await expect(page.getByText('Wrap the day?')).toBeVisible();
      await page.getByRole('button', { name: 'Wrap', exact: true }).last().click(); // the confirm box, drawn over the island
      await expect(island.getByRole('button', { name: 'Wrap', exact: true })).toHaveCount(0, { timeout: 30_000 });
      await expect.poll(async () => (await admin.from('set_log').select('id').eq('call_sheet_id', sheet).eq('kind', 'wrap')).data?.length).toBe(1);
      // Once wrapped it is the plain link again.
      await expect(island.getByRole('link', { name: /^On set · Day 1 · Wrapped/ })).toBeVisible({ timeout: 30_000 });
    } finally { await ctx.close(); await browser.close(); }
  });

  test('on a 320 px phone the On set pill stays inside the screen', async () => {
    test.setTimeout(120_000);
    // This test makes its own shoot day if the first one did not (it skips itself near midnight, or may run alone).
    const have = (await admin.from('call_sheets').select('id').eq('project_id', projectId)).data ?? [];
    if (!have.length) await admin.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: local(new Date()) });
    const browser = await chromium.launch({ executablePath: process.env.MC_LOCAL_CHROMIUM });
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    try {
      await signInAs(page, { email: email, password: PASSWORD });
      await page.goto('/studio?tab=production&view=onset');
      await chooseProject(page, projectId);
      await page.goto('/today');
      const dock = page.locator('[data-taskbar] .mc-taskbar');
      const link = dock.getByRole('link', { name: /^On set · Day 1/ });
      await expect(link).toBeVisible({ timeout: 30_000 });
      await expect.poll(async () => { const b = await link.boundingBox(); return b ? b.x + b.width : 9999; }).toBeLessThanOrEqual(320);
      await expect.poll(async () => (await link.boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0);
      // Polled like the pill above: the dock is still settling into its one-row layout a moment after the link shows (CI measured 329 px once, then 320 or less).
      await expect.poll(async () => { const c = await dock.getByRole('button', { name: 'Capture' }).boundingBox(); return c ? c.x + c.width : 9999; }).toBeLessThanOrEqual(320);
    } finally { await ctx.close(); await browser.close(); }
  });
});
