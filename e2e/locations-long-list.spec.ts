import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// Locations on the shared long-list bar (3.69): ten places get a jump box, "/" focuses it, Enter opens and focuses a
// place, a miss says so, and density packs the rows. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const PLACES = ['CAVE', 'RIDGE', 'HARBOUR', 'CHAPEL', 'FARMHOUSE', 'QUARRY', 'LIGHTHOUSE', 'MARKET', 'ORCHARD', 'STATION'];
const SCRIPT = PLACES.map((p, i) => `INT. ${p} - DAY\n\nScene ${i + 1}.\n`).join('\n');

test.describe('Locations long list (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  let projectId: string;
  const email = `loclong.${TAG}@journey.test`;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `loclong${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Places ${TAG}`, creator_id: userId, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('scripts').insert({ title: 'Places', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId });
    await admin.from('project_locations').insert(PLACES.map((name) => ({ project_id: projectId, name })));
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('project_locations').delete().eq('project_id', projectId);
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('jump to a place, miss, density', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email, password: PASSWORD });
    await page.goto('/studio?tab=production&view=locations');
    await chooseProject(page, projectId);
    await expect(page.getByRole('button', { name: /^CAVE/ })).toBeVisible({ timeout: 30_000 });

    const jump = page.getByLabel('Jump to location');
    await expect(jump).toBeVisible();
    await page.keyboard.press('/');
    await expect(jump).toBeFocused();
    await jump.fill('lighth');
    await jump.press('Enter');
    await expect(page.getByRole('button', { name: /^LIGHTHOUSE/ })).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('button', { name: /^LIGHTHOUSE/ })).toBeFocused();

    await jump.fill('zzz');
    await jump.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'No location matches' })).toBeVisible();

    const before = (await page.getByRole('button', { name: /^CAVE/ }).boundingBox())!.height;
    await page.getByRole('slider', { name: 'Density' }).click();
    await expect.poll(async () => (await page.getByRole('button', { name: /^CAVE/ }).boundingBox())!.height).toBeLessThan(before);
  });
});
