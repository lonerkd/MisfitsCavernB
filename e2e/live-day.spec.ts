import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// The director's live day (BACKLOG 3.51, slice 19): where today stands, the scene being shot with its shots, what is left. Read-only,
// on a phone. An outsider sees nothing of the production. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('The live day (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const owner = { id: '', email: `ld-owner.${TAG}@journey.test` };
  const outsider = { id: '', email: `ld-out.${TAG}@journey.test` };
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `ldowner${TAG}` })).id;
    outsider.id = (await stack.createUser({ email: outsider.email, password: PASSWORD, username: `ldout${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Live ${TAG}`, creator_id: owner.id, status: 'production' }).select('id').single()).data!.id;
    const d = new Date();
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await admin.from('shoot_days').insert({ project_id: projectId, day_number: 1, shoot_date: iso });
    await admin.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: iso });
    const scriptId = (await admin.from('scripts').insert({ title: 'Live', content: 'INT. KITCHEN - DAY\n', project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
    const scenes = (await admin.from('scenes').insert([
      { project_id: projectId, script_id: scriptId, ordinal: 0, scene_number: 1, title: 'INT. KITCHEN - DAY', heading: 'INT. KITCHEN - DAY', shoot_day: 1 },
      { project_id: projectId, script_id: scriptId, ordinal: 1, scene_number: 2, title: 'EXT. ROOF - NIGHT', heading: 'EXT. ROOF - NIGHT', shoot_day: 1 },
    ]).select('id, scene_number')).data!;
    await admin.from('shots').insert({ project_id: projectId, scene_id: scenes.find((s: { scene_number: number }) => s.scene_number === 1)!.id, shot_number: '1A', description: 'Wide' });
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
    for (const who of [owner, outsider]) if (who.id) await admin.auth.admin.deleteUser(who.id);
  });

  test('the owner reads the day on a phone: the state, the scene now, what is left; the card links to it', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAs(page, { email: owner.email, password: PASSWORD });
    await page.goto(`/direct/${projectId}`);
    await expect(page.getByRole('heading', { name: `Live ${TAG}` })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('region', { name: 'Where the day stands' })).toContainText('Not started yet');
    const now = page.getByRole('region', { name: 'Shooting now' });
    await expect(now).toContainText('Now: scene 1');
    await expect(now.getByRole('list', { name: 'Shots now' })).toContainText('1A · to shoot');
    await expect(page.getByRole('region', { name: 'Left today' })).toContainText('Scene 2');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/live-day-390.png` });
    await page.goto('/community');
    await page.getByRole('region', { name: 'The day at a glance' }).getByRole('link', { name: 'Live day' }).click();
    await expect(page).toHaveURL(new RegExp(`/direct/${projectId}`));
  });

  test('an outsider reads nothing of the production', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: outsider.email, password: PASSWORD });
    await page.goto(`/direct/${projectId}`);
    await expect(page.getByText('No dated shoot day yet')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('INT. KITCHEN')).toHaveCount(0);
  });
});
